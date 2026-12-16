import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ApiTags } from '@nestjs/swagger';
import {
  cambiarEstadoActividadSchema,
  crearActividadSchema,
  Rol,
  type CambiarEstadoActividadInput,
  type CrearActividadInput,
  type UsuarioSesion,
} from '@plaza/shared';
import { Roles, UsuarioActual } from '../../common/auth.decorators.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

/** Roles que ven y asignan actividades de todo el equipo. */
const ROLES_GESTION = [Rol.ADMIN, Rol.GERENTE, Rol.COMITE, Rol.JEFE_CD, Rol.JEFE_COMPRAS, Rol.JEFE_CATEGORIAS] as Rol[];

@Injectable()
export class ActivitiesService {
  private readonly logger = new Logger(ActivitiesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listar(usuario: UsuarioSesion, soloMias: boolean) {
    const verTodo = ROLES_GESTION.includes(usuario.rol) && !soloMias;
    return this.prisma.actividad.findMany({
      where: verTodo ? {} : { responsableId: usuario.id },
      orderBy: [{ estado: 'asc' }, { fechaFinPlan: 'asc' }],
      take: 200,
      include: {
        responsable: { select: { id: true, nombre: true } },
        proceso: { select: { id: true, codigo: true, nombre: true } },
        solicitud: { select: { id: true, codigo: true } },
      },
    });
  }

  async crear(datos: CrearActividadInput, usuario: UsuarioSesion) {
    const actividad = await this.prisma.actividad.create({ data: datos });
    await this.audit.registrar({ entidad: 'ACTIVIDAD', entidadId: actividad.id, accion: 'CREAR', estadoNuevo: actividad.estado, usuarioId: usuario.id });
    return actividad;
  }

  async cambiarEstado(id: number, { estado }: CambiarEstadoActividadInput, usuario: UsuarioSesion) {
    const actividad = await this.prisma.actividad.findUnique({ where: { id } });
    if (!actividad) throw new NotFoundException('Actividad no encontrada');
    if (actividad.responsableId !== usuario.id) throw new ForbiddenException('Solo el responsable puede actualizarla');

    const ahora = new Date();
    const actualizada = await this.prisma.actividad.update({
      where: { id },
      data: {
        estado,
        fechaInicioReal: actividad.fechaInicioReal ?? ahora,
        fechaFinReal: estado === 'COMPLETADA' ? ahora : null,
      },
    });
    await this.audit.registrar({
      entidad: 'ACTIVIDAD',
      entidadId: id,
      accion: 'CAMBIAR_ESTADO',
      estadoAnterior: actividad.estado,
      estadoNuevo: estado,
      usuarioId: usuario.id,
    });
    return actualizada;
  }

  /** Cada hora marca como vencidas las actividades abiertas que pasaron su fecha planificada. */
  @Cron(CronExpression.EVERY_HOUR)
  async marcarVencidas() {
    const { count } = await this.prisma.actividad.updateMany({
      where: { estado: { in: ['PENDIENTE', 'EN_CURSO'] }, fechaFinPlan: { lt: new Date() } },
      data: { estado: 'VENCIDA' },
    });
    if (count) this.logger.log(`${count} actividades marcadas como vencidas`);
  }
}

@ApiTags('3. Actividades')
@Controller('actividades')
export class ActivitiesController {
  constructor(private readonly actividades: ActivitiesService) {}

  @Get()
  listar(@UsuarioActual() usuario: UsuarioSesion, @Query('mias') mias?: string) {
    return this.actividades.listar(usuario, mias === 'true');
  }

  @Post()
  @Roles(...ROLES_GESTION)
  crear(@Body({ schema: crearActividadSchema }) body: CrearActividadInput, @UsuarioActual() usuario: UsuarioSesion) {
    return this.actividades.crear(body, usuario);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: cambiarEstadoActividadSchema }) body: CambiarEstadoActividadInput,
    @UsuarioActual() usuario: UsuarioSesion,
  ) {
    return this.actividades.cambiarEstado(id, body, usuario);
  }
}

@Module({
  controllers: [ActivitiesController],
  providers: [ActivitiesService],
})
export class ActivitiesModule {}
