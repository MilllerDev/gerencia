/** Enums del dominio. Sus valores coinciden con los enums de Prisma (apps/api/prisma/schema.prisma). */

export const TipoProceso = {
  ESTRATEGICO: 'ESTRATEGICO',
  OPERATIVO: 'OPERATIVO',
  APOYO: 'APOYO',
} as const;
export type TipoProceso = (typeof TipoProceso)[keyof typeof TipoProceso];

export const TipoSolicitud = {
  REPOSICION: 'REPOSICION',
  QUIEBRE: 'QUIEBRE',
  COMPRA: 'COMPRA',
  MERMA: 'MERMA',
} as const;
export type TipoSolicitud = (typeof TipoSolicitud)[keyof typeof TipoSolicitud];

export const TIPO_SOLICITUD_ETIQUETA: Record<TipoSolicitud, string> = {
  REPOSICION: 'Pedido de reposición',
  QUIEBRE: 'Reporte de quiebre de stock',
  COMPRA: 'Requerimiento de compra',
  MERMA: 'Baja por merma o vencimiento',
};

export const Prioridad = {
  BAJA: 'BAJA',
  MEDIA: 'MEDIA',
  ALTA: 'ALTA',
  URGENTE: 'URGENTE',
} as const;
export type Prioridad = (typeof Prioridad)[keyof typeof Prioridad];

export const EstadoActividad = {
  PENDIENTE: 'PENDIENTE',
  EN_CURSO: 'EN_CURSO',
  COMPLETADA: 'COMPLETADA',
  VENCIDA: 'VENCIDA',
} as const;
export type EstadoActividad = (typeof EstadoActividad)[keyof typeof EstadoActividad];

export const MotivoMerma = {
  VENCIMIENTO: 'VENCIMIENTO',
  DANIO: 'DANIO',
  ROBO: 'ROBO',
  OTRO: 'OTRO',
} as const;
export type MotivoMerma = (typeof MotivoMerma)[keyof typeof MotivoMerma];

export const OrigenDato = {
  /** Registrado con el sistema. */
  SISTEMA: 'SISTEMA',
  /** Línea base del proceso anterior (real o simulada) cargada para comparar. */
  HISTORICO: 'HISTORICO',
} as const;
export type OrigenDato = (typeof OrigenDato)[keyof typeof OrigenDato];
