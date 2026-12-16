import type { AccionSolicitud, EstadoActividad, EstadoSolicitud, Prioridad, Rol, TipoProceso, TipoSolicitud } from "@plaza/shared";

/** Formas de las respuestas de la API que usa la web (las devuelve apps/api). */

export interface SolicitudResumen {
  id: number;
  codigo: string;
  tipo: TipoSolicitud;
  estado: EstadoSolicitud;
  prioridad: Prioridad;
  descripcion: string;
  montoEstimado: number;
  createdAt: string;
  enviadaAt: string | null;
  fechaLimite: string | null;
  tienda: { id: number; codigo: string; nombre: string } | null;
  solicitante: { id: number; nombre: string };
}

export interface SolicitudDetalle extends Omit<SolicitudResumen, "tienda"> {
  decididaAt: string | null;
  atendidaAt: string | null;
  cerradaAt: string | null;
  vecesObservada: number;
  origen: "SISTEMA" | "HISTORICO";
  tienda: { id: number; codigo: string; nombre: string; zona: { nombre: string } } | null;
  proveedor: { razonSocial: string } | null;
  proceso: { id: number; codigo: string; nombre: string };
  detalles: {
    id: number;
    cantidadSolicitada: number;
    cantidadAtendida: number;
    costoUnitario: number;
    motivo: string | null;
    producto: { sku: string; nombre: string; unidad: string };
  }[];
  aprobaciones: {
    id: number;
    nivel: number;
    rolRequerido: Rol;
    decision: "APROBAR" | "OBSERVAR" | "RECHAZAR" | null;
    comentario: string | null;
    decididaAt: string | null;
    aprobador: { nombre: string } | null;
  }[];
  actividades: Actividad[];
  historial: {
    id: number;
    accion: string;
    estadoNuevo: string | null;
    comentario: string | null;
    createdAt: string;
    usuario: { nombre: string; rol: Rol } | null;
  }[];
  acciones: AccionSolicitud[];
}

export interface Actividad {
  id: number;
  titulo: string;
  estado: EstadoActividad;
  fechaInicioPlan: string;
  fechaFinPlan: string;
  fechaFinReal: string | null;
  responsable: { id: number; nombre: string };
  proceso?: { codigo: string; nombre: string };
  solicitud?: { id: number; codigo: string } | null;
}

export interface Proceso {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoProceso;
  objetivo: string | null;
  slaHoras: number | null;
  version: number;
  dueno: { nombre: string } | null;
  _count: { solicitudes: number; actividades: number; plantillas: number };
}

export interface Producto {
  id: number;
  sku: string;
  nombre: string;
  unidad: string;
  costo: number;
  perecible: boolean;
  categoria: { nombre: string };
}

export interface UsuarioListado {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  activo: boolean;
  ultimoAcceso: string | null;
  tiendaId: number | null;
  zonaId: number | null;
  tienda: { nombre: string } | null;
  zona: { nombre: string } | null;
}
