import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  actualizarUsuarioSchema,
  crearUsuarioSchema,
  Rol,
  usuarioTieneUbicacion,
  type ActualizarUsuarioInput,
  type CrearUsuarioInput,
  type UsuarioSesion,
} from '@plaza/shared';
import { Roles, UsuarioActual } from '../../common/auth.decorators.js';
import { hashPassword } from '../../common/password.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

/** Lo que se devuelve de un usuario: nunca el hash de la contraseña. */
const SELECCION = {
  id: true,
  nombre: true,
  email: true,
  rol: true,
  activo: true,
  ultimoAcceso: true,
  tiendaId: true,
  zonaId: true,
  tienda: { select: { id: true, nombre: true } },
  zona: { select: { id: true, nombre: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listar() {
    return this.prisma.usuario.findMany({
      orderBy: [{ rol: 'asc' }, { nombre: 'asc' }],
      select: SELECCION,
    });
  }

  /** Registro de un usuario nuevo por el administrador. */
  async crear(datos: CrearUsuarioInput, admin: UsuarioSesion) {
    if (await this.prisma.usuario.findUnique({ where: { email: datos.email } })) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }
    const { password, ...resto } = datos;
    return this.prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({
        data: { ...resto, ...ubicacion(datos.rol, datos), passwordHash: await hashPassword(password) },
        select: SELECCION,
      });
      await this.audit.registrar(
        { entidad: 'USUARIO', entidadId: usuario.id, accion: 'crear', estadoNuevo: usuario.rol, usuarioId: admin.id },
        tx,
      );
      return usuario;
    });
  }

  /** Cambio de nombre, rol, ubicación, estado o contraseña. */
  async actualizar(id: number, datos: ActualizarUsuarioInput, admin: UsuarioSesion) {
    const actual = await this.prisma.usuario.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Usuario no encontrado');
    if (id === admin.id && (datos.activo === false || (datos.rol && datos.rol !== Rol.ADMIN))) {
      throw new BadRequestException('No puedes desactivarte ni quitarte el rol de administrador');
    }

    const rol = datos.rol ?? actual.rol;
    const final = {
      rol,
      tiendaId: datos.tiendaId !== undefined ? datos.tiendaId : actual.tiendaId,
      zonaId: datos.zonaId !== undefined ? datos.zonaId : actual.zonaId,
    };
    if (!usuarioTieneUbicacion(final)) {
      throw new BadRequestException('El encargado de tienda necesita una tienda y el supervisor zonal una zona');
    }

    const { password, ...resto } = datos;
    return this.prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.update({
        where: { id },
        data: {
          ...resto,
          ...ubicacion(rol, final),
          ...(password ? { passwordHash: await hashPassword(password) } : {}),
        },
        select: SELECCION,
      });
      const cambios = [
        datos.rol && datos.rol !== actual.rol ? `rol: ${actual.rol} → ${datos.rol}` : null,
        datos.activo !== undefined && datos.activo !== actual.activo ? (datos.activo ? 'activado' : 'desactivado') : null,
        password ? 'contraseña restablecida' : null,
      ].filter(Boolean);
      await this.audit.registrar(
        {
          entidad: 'USUARIO',
          entidadId: id,
          accion: 'editar',
          estadoAnterior: actual.activo ? actual.rol : 'INACTIVO',
          estadoNuevo: usuario.activo ? usuario.rol : 'INACTIVO',
          comentario: cambios.join(', ') || null,
          usuarioId: admin.id,
        },
        tx,
      );
      return usuario;
    });
  }
}

/** Solo el encargado guarda tienda y solo el supervisor guarda zona. */
function ubicacion(rol: Rol, u: { tiendaId?: number | null; zonaId?: number | null }) {
  return {
    tiendaId: rol === Rol.ENCARGADO_TIENDA ? (u.tiendaId ?? null) : null,
    zonaId: rol === Rol.SUPERVISOR_ZONAL ? (u.zonaId ?? null) : null,
  };
}

@ApiTags('1. Usuarios y autenticación')
@Controller('usuarios')
@Roles(Rol.ADMIN)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  listar() {
    return this.users.listar();
  }

  @Post()
  crear(@Body({ schema: crearUsuarioSchema }) body: CrearUsuarioInput, @UsuarioActual() admin: UsuarioSesion) {
    return this.users.crear(body, admin);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: actualizarUsuarioSchema }) body: ActualizarUsuarioInput,
    @UsuarioActual() admin: UsuarioSesion,
  ) {
    return this.users.actualizar(id, body, admin);
  }
}

@Module({
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
