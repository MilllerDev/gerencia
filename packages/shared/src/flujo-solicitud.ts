import { Rol } from './roles.js';
import { Prioridad, TipoSolicitud } from './catalogos.js';

/**
 * Máquina de estados de una solicitud.
 *
 * La API la usa para rechazar transiciones inválidas y la web para mostrar
 * solo los botones que el usuario puede pulsar. Es la única fuente de verdad
 * del flujo: si cambia una regla, se cambia aquí.
 */

export const EstadoSolicitud = {
  BORRADOR: 'BORRADOR',
  ENVIADA: 'ENVIADA',
  OBSERVADA: 'OBSERVADA',
  APROBADA: 'APROBADA',
  RECHAZADA: 'RECHAZADA',
  EN_ATENCION: 'EN_ATENCION',
  ATENDIDA: 'ATENDIDA',
  CERRADA: 'CERRADA',
  ANULADA: 'ANULADA',
} as const;
export type EstadoSolicitud = (typeof EstadoSolicitud)[keyof typeof EstadoSolicitud];

export const ESTADO_SOLICITUD_ETIQUETA: Record<EstadoSolicitud, string> = {
  BORRADOR: 'Borrador',
  ENVIADA: 'Enviada (por aprobar)',
  OBSERVADA: 'Observada',
  APROBADA: 'Aprobada',
  RECHAZADA: 'Rechazada',
  EN_ATENCION: 'En atención',
  ATENDIDA: 'Atendida',
  CERRADA: 'Cerrada',
  ANULADA: 'Anulada',
};

export const ESTADOS_FINALES: readonly EstadoSolicitud[] = [
  EstadoSolicitud.RECHAZADA,
  EstadoSolicitud.CERRADA,
  EstadoSolicitud.ANULADA,
];

export const AccionSolicitud = {
  ENVIAR: 'ENVIAR',
  APROBAR: 'APROBAR',
  OBSERVAR: 'OBSERVAR',
  RECHAZAR: 'RECHAZAR',
  REENVIAR: 'REENVIAR',
  ANULAR: 'ANULAR',
  INICIAR_ATENCION: 'INICIAR_ATENCION',
  MARCAR_ATENDIDA: 'MARCAR_ATENDIDA',
  CONFIRMAR_RECEPCION: 'CONFIRMAR_RECEPCION',
} as const;
export type AccionSolicitud = (typeof AccionSolicitud)[keyof typeof AccionSolicitud];

/** Quién puede ejecutar una acción, relativo a la solicitud. */
export type Actor = 'SOLICITANTE' | 'APROBADOR' | 'EJECUTOR';

interface Transicion {
  desde: readonly EstadoSolicitud[];
  /** Estado destino. APROBAR puede quedarse en ENVIADA si faltan niveles: lo resuelve `aplicarAccion`. */
  hacia: EstadoSolicitud;
  actor: Actor;
  requiereComentario: boolean;
  etiqueta: string;
}

export const TRANSICIONES: Record<AccionSolicitud, Transicion> = {
  ENVIAR: { desde: ['BORRADOR'], hacia: 'ENVIADA', actor: 'SOLICITANTE', requiereComentario: false, etiqueta: 'Enviar' },
  APROBAR: { desde: ['ENVIADA'], hacia: 'APROBADA', actor: 'APROBADOR', requiereComentario: false, etiqueta: 'Aprobar' },
  OBSERVAR: { desde: ['ENVIADA'], hacia: 'OBSERVADA', actor: 'APROBADOR', requiereComentario: true, etiqueta: 'Observar' },
  RECHAZAR: { desde: ['ENVIADA'], hacia: 'RECHAZADA', actor: 'APROBADOR', requiereComentario: true, etiqueta: 'Rechazar' },
  REENVIAR: { desde: ['OBSERVADA'], hacia: 'ENVIADA', actor: 'SOLICITANTE', requiereComentario: false, etiqueta: 'Corregir y reenviar' },
  ANULAR: { desde: ['BORRADOR', 'OBSERVADA'], hacia: 'ANULADA', actor: 'SOLICITANTE', requiereComentario: true, etiqueta: 'Anular' },
  INICIAR_ATENCION: { desde: ['APROBADA'], hacia: 'EN_ATENCION', actor: 'EJECUTOR', requiereComentario: false, etiqueta: 'Iniciar atención' },
  MARCAR_ATENDIDA: { desde: ['EN_ATENCION'], hacia: 'ATENDIDA', actor: 'EJECUTOR', requiereComentario: false, etiqueta: 'Marcar como atendida' },
  CONFIRMAR_RECEPCION: { desde: ['ATENDIDA'], hacia: 'CERRADA', actor: 'SOLICITANTE', requiereComentario: false, etiqueta: 'Confirmar recepción' },
};

/** Supuestos del proyecto (montos en soles). Ajustarlos con la empresa. */
export const UMBRAL_COMPRA_GERENCIA = 5000;
export const UMBRAL_MERMA_CATEGORIAS = 500;

/** Horas máximas desde el envío hasta el cierre, por tipo (supuestos). */
export const SLA_HORAS: Record<TipoSolicitud, number> = {
  QUIEBRE: 24,
  REPOSICION: 48,
  MERMA: 72,
  COMPRA: 120,
};

export const PRIORIDAD_POR_DEFECTO: Record<TipoSolicitud, Prioridad> = {
  QUIEBRE: 'URGENTE',
  REPOSICION: 'MEDIA',
  MERMA: 'MEDIA',
  COMPRA: 'ALTA',
};

/** Roles que pueden registrar cada tipo de solicitud. */
export const ROLES_SOLICITANTES: Record<TipoSolicitud, readonly Rol[]> = {
  REPOSICION: [Rol.ENCARGADO_TIENDA],
  QUIEBRE: [Rol.ENCARGADO_TIENDA],
  MERMA: [Rol.ENCARGADO_TIENDA],
  COMPRA: [Rol.JEFE_CD, Rol.JEFE_COMPRAS],
};

/** Rol que atiende la solicitud una vez aprobada. */
export const ROL_EJECUTOR: Record<TipoSolicitud, Rol> = {
  REPOSICION: Rol.JEFE_CD,
  QUIEBRE: Rol.JEFE_CD,
  COMPRA: Rol.JEFE_COMPRAS,
  MERMA: Rol.ENCARGADO_TIENDA,
};

/**
 * Niveles de aprobación, en orden. Cada nivel lo resuelve un rol.
 * El supervisor zonal solo aprueba solicitudes de tiendas de su zona (lo valida la API).
 */
export function nivelesAprobacion(tipo: TipoSolicitud, monto: number): Rol[] {
  switch (tipo) {
    case 'REPOSICION':
      return [Rol.SUPERVISOR_ZONAL];
    case 'QUIEBRE':
      return [Rol.JEFE_CD];
    case 'COMPRA':
      return monto > UMBRAL_COMPRA_GERENCIA ? [Rol.JEFE_COMPRAS, Rol.GERENTE] : [Rol.JEFE_COMPRAS];
    case 'MERMA':
      return monto > UMBRAL_MERMA_CATEGORIAS ? [Rol.SUPERVISOR_ZONAL, Rol.JEFE_CATEGORIAS] : [Rol.SUPERVISOR_ZONAL];
  }
}

/** Datos mínimos de la solicitud y del usuario para decidir qué puede hacer. */
export interface ContextoFlujo {
  estado: EstadoSolicitud;
  tipo: TipoSolicitud;
  /** Rol que debe decidir el nivel de aprobación pendiente (null si no hay nivel pendiente). */
  rolAprobadorActual: Rol | null;
  esSolicitante: boolean;
  rolUsuario: Rol;
}

function esActor(actor: Actor, ctx: ContextoFlujo): boolean {
  switch (actor) {
    case 'SOLICITANTE':
      return ctx.esSolicitante;
    case 'APROBADOR':
      return ctx.rolAprobadorActual !== null && ctx.rolUsuario === ctx.rolAprobadorActual;
    case 'EJECUTOR':
      return ctx.rolUsuario === ROL_EJECUTOR[ctx.tipo];
  }
}

export function accionesDisponibles(ctx: ContextoFlujo): AccionSolicitud[] {
  return (Object.keys(TRANSICIONES) as AccionSolicitud[]).filter((accion) => {
    const t = TRANSICIONES[accion];
    return t.desde.includes(ctx.estado) && esActor(t.actor, ctx);
  });
}

export type ResultadoAccion =
  | { ok: true; estadoNuevo: EstadoSolicitud; avanzaNivel: boolean }
  | { ok: false; error: string };

/**
 * Valida una acción y calcula el estado resultante.
 * `quedanNiveles` indica si, tras aprobar el nivel actual, aún falta otro nivel.
 */
export function aplicarAccion(
  ctx: ContextoFlujo,
  accion: AccionSolicitud,
  opciones: { comentario?: string | null; quedanNiveles?: boolean } = {},
): ResultadoAccion {
  const t = TRANSICIONES[accion];
  if (!t.desde.includes(ctx.estado)) {
    return { ok: false, error: `No se puede "${t.etiqueta}" una solicitud en estado ${ESTADO_SOLICITUD_ETIQUETA[ctx.estado]}.` };
  }
  if (!esActor(t.actor, ctx)) {
    return { ok: false, error: `Tu rol no puede "${t.etiqueta}" esta solicitud.` };
  }
  if (t.requiereComentario && !opciones.comentario?.trim()) {
    return { ok: false, error: `"${t.etiqueta}" requiere un comentario.` };
  }
  if (accion === 'APROBAR' && opciones.quedanNiveles) {
    return { ok: true, estadoNuevo: 'ENVIADA', avanzaNivel: true };
  }
  return { ok: true, estadoNuevo: t.hacia, avanzaNivel: accion === 'APROBAR' };
}
