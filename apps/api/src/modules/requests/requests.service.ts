import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  accionesDisponibles,
  aplicarAccion,
  MS_POR_HORA,
  nivelesAprobacion,
  PRIORIDAD_POR_DEFECTO,
  ROLES_SOLICITANTES,
  SLA_HORAS,
  type AccionSolicitudInput,
  type CrearSolicitudInput,
  type EstadoSolicitud,
  type TipoSolicitud,
  type UsuarioSesion,
} from '@plaza/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

/** Proceso (por código) al que pertenece cada tipo de solicitud. Ver seed. */
export const PROCESO_POR_TIPO: Record<TipoSolicitud, string> = {
  REPOSICION: 'P-DIS',
  QUIEBRE: 'P-DIS',
  COMPRA: 'P-COM',
  MERMA: 'P-OPT',
};

const PREFIJO: Record<TipoSolicitud, string> = { REPOSICION: 'REP', QUIEBRE: 'QUI', COMPRA: 'COM', MERMA: 'MER' };

export interface FiltrosSolicitud {
  estado?: EstadoSolicitud;
  tipo?: TipoSolicitud;
}

@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Qué solicitudes puede ver cada rol. */
  alcance(usuario: UsuarioSesion): Prisma.SolicitudWhereInput {
    switch (usuario.rol) {
      case 'ENCARGADO_TIENDA':
        return { tiendaId: usuario.tiendaId ?? -1 };
      case 'SUPERVISOR_ZONAL':
        return { tienda: { zonaId: usuario.zonaId ?? -1 } };
      case 'ALMACENERO':
        return { tipo: { in: ['REPOSICION', 'QUIEBRE'] } };
      case 'AUXILIAR_INVENTARIOS':
        return { tipo: { in: ['QUIEBRE', 'MERMA'] } };
      default:
        return {};
    }
  }

  listar(usuario: UsuarioSesion, filtros: FiltrosSolicitud) {
    return this.prisma.solicitud.findMany({
      where: { AND: [this.alcance(usuario), { estado: filtros.estado, tipo: filtros.tipo }] },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        tienda: { select: { id: true, codigo: true, nombre: true } },
        solicitante: { select: { id: true, nombre: true } },
      },
    });
  }

  async detalle(id: number, usuario: UsuarioSesion) {
    const s = await this.prisma.solicitud.findFirst({
      where: { AND: [{ id }, this.alcance(usuario)] },
      include: {
        tienda: { include: { zona: true } },
        proveedor: true,
        proceso: { select: { id: true, codigo: true, nombre: true } },
        solicitante: { select: { id: true, nombre: true, rol: true } },
        detalles: { include: { producto: { select: { id: true, sku: true, nombre: true, unidad: true } } } },
        aprobaciones: { orderBy: [{ createdAt: 'asc' }, { nivel: 'asc' }], include: { aprobador: { select: { id: true, nombre: true } } } },
        actividades: { orderBy: { fechaInicioPlan: 'asc' }, include: { responsable: { select: { id: true, nombre: true } } } },
      },
    });
    if (!s) throw new NotFoundException('Solicitud no encontrada');

    const pendiente = this.aprobacionPendiente(s);
    const acciones = accionesDisponibles({
      estado: s.estado,
      tipo: s.tipo,
      rolAprobadorActual: pendiente?.rolRequerido ?? null,
      esSolicitante: s.solicitanteId === usuario.id,
      rolUsuario: usuario.rol,
    }).filter((a) => !(pendiente?.rolRequerido === 'SUPERVISOR_ZONAL' && ['APROBAR', 'OBSERVAR', 'RECHAZAR'].includes(a) && s.tienda?.zonaId !== usuario.zonaId));

    const historial = await this.audit.deEntidad('SOLICITUD', id);
    return { ...s, acciones, historial };
  }

  async crear(datos: CrearSolicitudInput, usuario: UsuarioSesion) {
    if (!ROLES_SOLICITANTES[datos.tipo].includes(usuario.rol)) {
      throw new ForbiddenException('Tu rol no puede registrar este tipo de solicitud');
    }
    const tiendaId = usuario.rol === 'ENCARGADO_TIENDA' ? usuario.tiendaId : (datos.tiendaId ?? null);
    if (datos.tipo !== 'COMPRA' && !tiendaId) throw new BadRequestException('La solicitud debe indicar la tienda');

    const proceso = await this.prisma.proceso.findUniqueOrThrow({ where: { codigo: PROCESO_POR_TIPO[datos.tipo] } });
    const productos = await this.prisma.producto.findMany({ where: { id: { in: datos.detalles.map((d) => d.productoId) } } });
    const costo = new Map(productos.map((p) => [p.id, p.costo]));
    if (costo.size !== new Set(datos.detalles.map((d) => d.productoId)).size) throw new BadRequestException('Hay productos que no existen');

    const monto = datos.detalles.reduce((t, d) => t + d.cantidad * costo.get(d.productoId)!.toNumber(), 0);

    return this.prisma.$transaction(async (tx) => {
      const creada = await tx.solicitud.create({
        data: {
          codigo: `TMP-${crypto.randomUUID()}`,
          tipo: datos.tipo,
          prioridad: datos.prioridad ?? PRIORIDAD_POR_DEFECTO[datos.tipo],
          descripcion: datos.descripcion,
          montoEstimado: monto,
          procesoId: proceso.id,
          tiendaId,
          proveedorId: datos.proveedorId,
          solicitanteId: usuario.id,
          detalles: {
            create: datos.detalles.map((d) => ({
              productoId: d.productoId,
              cantidadSolicitada: d.cantidad,
              costoUnitario: costo.get(d.productoId)!,
              motivo: d.motivo,
            })),
          },
        },
      });
      const solicitud = await tx.solicitud.update({
        where: { id: creada.id },
        data: { codigo: `${PREFIJO[datos.tipo]}-${String(creada.id).padStart(6, '0')}` },
      });
      await this.audit.registrar({ entidad: 'SOLICITUD', entidadId: solicitud.id, accion: 'CREAR', estadoNuevo: 'BORRADOR', usuarioId: usuario.id }, tx);
      return solicitud;
    });
  }

  /** Ejecuta una acción del flujo (enviar, aprobar, observar, atender…) validándola con la máquina de estados compartida. */
  async ejecutarAccion(id: number, input: AccionSolicitudInput, usuario: UsuarioSesion) {
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.solicitud.findFirst({
        where: { AND: [{ id }, this.alcance(usuario)] },
        include: { tienda: true, detalles: true, aprobaciones: { where: { decision: null } } },
      });
      if (!s) throw new NotFoundException('Solicitud no encontrada');

      const pendiente = this.aprobacionPendiente(s);
      if (pendiente?.rolRequerido === 'SUPERVISOR_ZONAL' && usuario.rol === 'SUPERVISOR_ZONAL' && s.tienda?.zonaId !== usuario.zonaId) {
        throw new ForbiddenException('La tienda no pertenece a tu zona');
      }

      const resultado = aplicarAccion(
        {
          estado: s.estado,
          tipo: s.tipo,
          rolAprobadorActual: pendiente?.rolRequerido ?? null,
          esSolicitante: s.solicitanteId === usuario.id,
          rolUsuario: usuario.rol,
        },
        input.accion,
        { comentario: input.comentario, quedanNiveles: s.aprobaciones.some((a) => a.nivel > s.nivelAprobacion) },
      );
      if (!resultado.ok) throw new BadRequestException(resultado.error);

      const ahora = new Date();
      const data: Prisma.SolicitudUpdateInput = { estado: resultado.estadoNuevo };
      const cerrarRonda = () => tx.aprobacion.deleteMany({ where: { solicitudId: id, decision: null } });
      const decidirNivel = (decision: 'APROBAR' | 'OBSERVAR' | 'RECHAZAR') =>
        tx.aprobacion.update({
          where: { id: pendiente!.id },
          data: { decision, aprobadorId: usuario.id, comentario: input.comentario, decididaAt: ahora },
        });

      switch (input.accion) {
        case 'ENVIAR':
        case 'REENVIAR': {
          await cerrarRonda();
          const niveles = nivelesAprobacion(s.tipo, s.montoEstimado.toNumber());
          await tx.aprobacion.createMany({
            data: niveles.map((rolRequerido, i) => ({ solicitudId: id, nivel: i + 1, rolRequerido })),
          });
          data.nivelAprobacion = 1;
          if (input.accion === 'ENVIAR') {
            data.enviadaAt = ahora;
            data.fechaLimite = new Date(ahora.getTime() + SLA_HORAS[s.tipo] * MS_POR_HORA);
          }
          // TODO: notificar al aprobador del nivel 1.
          break;
        }
        case 'APROBAR':
          await decidirNivel('APROBAR');
          if (resultado.estadoNuevo === 'ENVIADA') {
            data.nivelAprobacion = s.nivelAprobacion + 1;
          } else {
            data.decididaAt = ahora;
            data.nivelAprobacion = 0;
            await this.generarActividades(tx, s.id, s.procesoId, s.solicitanteId, ahora);
          }
          break;
        case 'OBSERVAR':
          await decidirNivel('OBSERVAR');
          await cerrarRonda();
          data.vecesObservada = { increment: 1 };
          break;
        case 'RECHAZAR':
          await decidirNivel('RECHAZAR');
          await cerrarRonda();
          data.decididaAt = ahora;
          break;
        case 'MARCAR_ATENDIDA': {
          const atendidas = new Map(input.cantidadesAtendidas?.map((c) => [c.detalleId, c.cantidad]));
          for (const d of s.detalles) {
            await tx.detalleSolicitud.update({
              where: { id: d.id },
              data: { cantidadAtendida: atendidas.get(d.id) ?? d.cantidadSolicitada },
            });
          }
          data.atendidaAt = ahora;
          break;
        }
        case 'CONFIRMAR_RECEPCION':
          data.cerradaAt = ahora;
          break;
        case 'INICIAR_ATENCION':
        case 'ANULAR':
          break;
      }

      const actualizada = await tx.solicitud.update({ where: { id }, data });
      await this.audit.registrar(
        {
          entidad: 'SOLICITUD',
          entidadId: id,
          accion: input.accion,
          estadoAnterior: s.estado,
          estadoNuevo: actualizada.estado,
          comentario: input.comentario,
          usuarioId: usuario.id,
        },
        tx,
      );
      return actualizada;
    });
  }

  /** Nivel de aprobación que está esperando decisión, si lo hay. */
  private aprobacionPendiente<T extends { nivel: number; decision: string | null }>(s: {
    estado: EstadoSolicitud;
    nivelAprobacion: number;
    aprobaciones: T[];
  }): T | null {
    if (s.estado !== 'ENVIADA') return null;
    return s.aprobaciones.find((a) => a.nivel === s.nivelAprobacion && a.decision === null) ?? null;
  }

  /** Crea las actividades de la plantilla del proceso, asignando al responsable con menos carga. */
  private async generarActividades(tx: Prisma.TransactionClient, solicitudId: number, procesoId: number, solicitanteId: number, desde: Date) {
    const plantillas = await tx.plantillaActividad.findMany({ where: { procesoId }, orderBy: { orden: 'asc' } });
    let inicio = desde;
    for (const p of plantillas) {
      const responsableId =
        p.rolResponsable === 'ENCARGADO_TIENDA'
          ? solicitanteId
          : (
              await tx.usuario.findFirst({
                where: { rol: p.rolResponsable, activo: true },
                orderBy: { actividades: { _count: 'asc' } },
              })
            )?.id;
      if (!responsableId) continue;
      const fin = new Date(inicio.getTime() + p.duracionHoras * MS_POR_HORA);
      await tx.actividad.create({
        data: { titulo: p.nombre, procesoId, solicitudId, responsableId, fechaInicioPlan: inicio, fechaFinPlan: fin },
      });
      inicio = fin;
    }
  }
}
