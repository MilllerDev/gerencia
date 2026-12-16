import { Body, Controller, Get, Injectable, Module, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Rol, type UsuarioSesion } from '@plaza/shared';
import { z } from 'zod';
import { Roles, UsuarioActual } from '../../common/auth.decorators.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RequestsModule } from '../requests/requests.module.js';
import { RequestsService } from '../requests/requests.service.js';

const ROLES_APROBADORES = [Rol.GERENTE, Rol.JEFE_CATEGORIAS, Rol.JEFE_COMPRAS, Rol.JEFE_CD, Rol.SUPERVISOR_ZONAL] as Rol[];

const decisionSchema = z
  .object({
    decision: z.enum(['APROBAR', 'OBSERVAR', 'RECHAZAR']),
    comentario: z.string().trim().max(1000).optional(),
  })
  .refine((d) => d.decision === 'APROBAR' || !!d.comentario, {
    message: 'Observar o rechazar requiere un comentario',
    path: ['comentario'],
  });
type DecisionInput = z.infer<typeof decisionSchema>;

@Injectable()
export class ApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Bandeja: solicitudes cuyo nivel pendiente corresponde al rol (y zona) del usuario. */
  async pendientes(usuario: UsuarioSesion) {
    const candidatas = await this.prisma.solicitud.findMany({
      where: {
        estado: 'ENVIADA',
        aprobaciones: { some: { decision: null, rolRequerido: usuario.rol } },
        ...(usuario.rol === 'SUPERVISOR_ZONAL' ? { tienda: { zonaId: usuario.zonaId ?? -1 } } : {}),
      },
      orderBy: [{ prioridad: 'desc' }, { enviadaAt: 'asc' }],
      include: {
        tienda: { select: { codigo: true, nombre: true } },
        solicitante: { select: { nombre: true } },
        aprobaciones: { where: { decision: null } },
      },
    });
    return candidatas
      .filter((s) => s.aprobaciones.some((a) => a.nivel === s.nivelAprobacion && a.rolRequerido === usuario.rol))
      .map((s) => ({ ...s, aprobaciones: undefined })); // las rondas solo servían para filtrar
  }

  /** Decisiones que tomó el usuario. */
  historial(usuario: UsuarioSesion) {
    return this.prisma.aprobacion.findMany({
      where: { aprobadorId: usuario.id },
      orderBy: { decididaAt: 'desc' },
      take: 100,
      include: { solicitud: { select: { id: true, codigo: true, tipo: true, estado: true } } },
    });
  }
}

@ApiTags('5. Aprobaciones')
@Controller('aprobaciones')
@Roles(...ROLES_APROBADORES)
export class ApprovalsController {
  constructor(
    private readonly aprobaciones: ApprovalsService,
    private readonly solicitudes: RequestsService,
  ) {}

  @Get('pendientes')
  pendientes(@UsuarioActual() usuario: UsuarioSesion) {
    return this.aprobaciones.pendientes(usuario);
  }

  @Get('historial')
  historial(@UsuarioActual() usuario: UsuarioSesion) {
    return this.aprobaciones.historial(usuario);
  }

  /** Aprobar, observar o rechazar. Usa el mismo flujo que /solicitudes/:id/acciones. */
  @Post(':solicitudId/decision')
  decidir(
    @Param('solicitudId', ParseIntPipe) solicitudId: number,
    @Body({ schema: decisionSchema }) body: DecisionInput,
    @UsuarioActual() usuario: UsuarioSesion,
  ) {
    return this.solicitudes.ejecutarAccion(solicitudId, { accion: body.decision, comentario: body.comentario }, usuario);
  }
}

@Module({
  imports: [RequestsModule],
  controllers: [ApprovalsController],
  providers: [ApprovalsService],
})
export class ApprovalsModule {}
