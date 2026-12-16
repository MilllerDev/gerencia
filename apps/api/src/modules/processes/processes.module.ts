import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { crearProcesoSchema, Rol, type CrearProcesoInput, type UsuarioSesion } from '@plaza/shared';
import { Roles, UsuarioActual } from '../../common/auth.decorators.js';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class ProcessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listar() {
    return this.prisma.proceso.findMany({
      orderBy: [{ tipo: 'asc' }, { codigo: 'asc' }],
      include: {
        dueno: { select: { id: true, nombre: true } },
        _count: { select: { solicitudes: true, actividades: true, plantillas: true } },
      },
    });
  }

  async detalle(id: number) {
    const proceso = await this.prisma.proceso.findUnique({
      where: { id },
      include: {
        dueno: { select: { id: true, nombre: true } },
        documentos: true,
        plantillas: { orderBy: { orden: 'asc' } },
      },
    });
    if (!proceso) throw new NotFoundException('Proceso no encontrado');
    return proceso;
  }

  async crear(datos: CrearProcesoInput, usuario: UsuarioSesion) {
    const proceso = await this.prisma.proceso.create({ data: datos });
    await this.audit.registrar({ entidad: 'PROCESO', entidadId: proceso.id, accion: 'CREAR', usuarioId: usuario.id });
    return proceso;
  }
}

@ApiTags('2. Procesos')
@Controller('procesos')
export class ProcessesController {
  constructor(private readonly procesos: ProcessesService) {}

  @Get()
  listar() {
    return this.procesos.listar();
  }

  @Get(':id')
  detalle(@Param('id', ParseIntPipe) id: number) {
    return this.procesos.detalle(id);
  }

  // TODO: editar (sube la versión), adjuntar documentos y editar plantillas de actividades.
  @Post()
  @Roles(Rol.ADMIN, Rol.GERENTE, Rol.JEFE_CATEGORIAS)
  crear(@Body({ schema: crearProcesoSchema }) body: CrearProcesoInput, @UsuarioActual() usuario: UsuarioSesion) {
    return this.procesos.crear(body, usuario);
  }
}

@Module({
  controllers: [ProcessesController],
  providers: [ProcessesService],
})
export class ProcessesModule {}
