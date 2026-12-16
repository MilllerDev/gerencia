import { z } from 'zod';
import { EstadoActividad, MotivoMerma, Prioridad, TipoProceso, TipoSolicitud } from './catalogos.js';
import { AccionSolicitud, TRANSICIONES } from './flujo-solicitud.js';
import { Rol } from './roles.js';

/**
 * Esquemas de validación compartidos: la web los usa en sus formularios
 * y la API en sus endpoints. Una sola definición para ambos lados.
 */

const valores = <T extends Record<string, string>>(o: T) =>
  Object.values(o) as [T[keyof T], ...T[keyof T][]];

export const loginSchema = z.object({
  email: z.email('Correo no válido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
});
export type LoginInput = z.infer<typeof loginSchema>;

/** Encargados necesitan su tienda y supervisores su zona: así se limita lo que ven. */
const ubicacionDelRol = <T extends { rol?: Rol; tiendaId?: number | null; zonaId?: number | null }>(u: T) =>
  (u.rol !== Rol.ENCARGADO_TIENDA || !!u.tiendaId) && (u.rol !== Rol.SUPERVISOR_ZONAL || !!u.zonaId);
const MENSAJE_UBICACION = {
  message: 'El encargado de tienda necesita una tienda y el supervisor zonal una zona',
  path: ['rol'],
};

export const crearUsuarioSchema = z
  .object({
    nombre: z.string().trim().min(3, 'Escribe el nombre completo').max(120),
    email: z.email('Correo no válido').trim().toLowerCase(),
    password: z.string({ error: 'Escribe una contraseña' }).min(8, 'Mínimo 8 caracteres').max(100),
    rol: z.enum(valores(Rol)),
    tiendaId: z.number().int().positive().nullable().optional(),
    zonaId: z.number().int().positive().nullable().optional(),
  })
  .refine(ubicacionDelRol, MENSAJE_UBICACION);
export type CrearUsuarioInput = z.infer<typeof crearUsuarioSchema>;

/** Edición: todo opcional; la contraseña solo se envía si se quiere restablecer. */
export const actualizarUsuarioSchema = z.object({
  nombre: z.string().trim().min(3, 'Escribe el nombre completo').max(120).optional(),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(100).optional(),
  rol: z.enum(valores(Rol)).optional(),
  activo: z.boolean().optional(),
  tiendaId: z.number().int().positive().nullable().optional(),
  zonaId: z.number().int().positive().nullable().optional(),
});
export type ActualizarUsuarioInput = z.infer<typeof actualizarUsuarioSchema>;

/** Para validar el estado final de un usuario tras una edición. */
export const usuarioTieneUbicacion = ubicacionDelRol;

export const detalleSolicitudSchema = z.object({
  productoId: z.number().int().positive(),
  cantidad: z.number().positive('La cantidad debe ser mayor que 0'),
  motivo: z.enum(valores(MotivoMerma)).optional(),
});

export const crearSolicitudSchema = z
  .object({
    tipo: z.enum(valores(TipoSolicitud)),
    prioridad: z.enum(valores(Prioridad)).optional(),
    descripcion: z.string().trim().min(5, 'Describe la solicitud').max(1000),
    tiendaId: z.number().int().positive().optional(),
    proveedorId: z.number().int().positive().optional(),
    detalles: z.array(detalleSolicitudSchema).min(1, 'Agrega al menos un producto'),
  })
  .refine((s) => s.tipo !== 'MERMA' || s.detalles.every((d) => d.motivo), {
    message: 'Cada producto dado de baja necesita un motivo',
    path: ['detalles'],
  });
export type CrearSolicitudInput = z.infer<typeof crearSolicitudSchema>;

export const accionSolicitudSchema = z
  .object({
    accion: z.enum(valores(AccionSolicitud)),
    comentario: z.string().trim().max(1000).optional(),
    /** Solo para MARCAR_ATENDIDA: unidades atendidas por detalle. */
    cantidadesAtendidas: z
      .array(z.object({ detalleId: z.number().int().positive(), cantidad: z.number().min(0) }))
      .optional(),
  })
  .refine((a) => !TRANSICIONES[a.accion].requiereComentario || !!a.comentario, {
    message: 'Esta acción requiere un comentario',
    path: ['comentario'],
  });
export type AccionSolicitudInput = z.infer<typeof accionSolicitudSchema>;

export const crearProcesoSchema = z.object({
  codigo: z.string().trim().min(2).max(20),
  nombre: z.string().trim().min(3).max(120),
  tipo: z.enum(valores(TipoProceso)),
  descripcion: z.string().trim().max(2000).optional(),
  objetivo: z.string().trim().max(1000).optional(),
  alcance: z.string().trim().max(1000).optional(),
  entradas: z.string().trim().max(1000).optional(),
  salidas: z.string().trim().max(1000).optional(),
  slaHoras: z.number().int().positive().optional(),
  duenoId: z.number().int().positive().optional(),
});
export type CrearProcesoInput = z.infer<typeof crearProcesoSchema>;

export const crearActividadSchema = z
  .object({
    titulo: z.string().trim().min(3).max(160),
    descripcion: z.string().trim().max(1000).optional(),
    procesoId: z.number().int().positive(),
    solicitudId: z.number().int().positive().optional(),
    responsableId: z.number().int().positive(),
    fechaInicioPlan: z.coerce.date(),
    fechaFinPlan: z.coerce.date(),
  })
  .refine((a) => a.fechaFinPlan >= a.fechaInicioPlan, {
    message: 'La fecha de fin no puede ser anterior a la de inicio',
    path: ['fechaFinPlan'],
  });
export type CrearActividadInput = z.infer<typeof crearActividadSchema>;

export const cambiarEstadoActividadSchema = z.object({
  estado: z.enum([EstadoActividad.EN_CURSO, EstadoActividad.COMPLETADA]),
});
export type CambiarEstadoActividadInput = z.infer<typeof cambiarEstadoActividadSchema>;

export const rangoFechasSchema = z.object({
  desde: z.coerce.date().optional(),
  hasta: z.coerce.date().optional(),
});
