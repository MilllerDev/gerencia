import type { Rol } from './roles.js';
import type { CodigoKpi, SentidoKpi, UnidadKpi } from './kpis.js';

/** Respuestas de la API que consume la web. */

export interface UsuarioSesion {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  tiendaId: number | null;
  zonaId: number | null;
}

export interface KpiComparativo {
  codigo: CodigoKpi;
  nombre: string;
  unidad: UnidadKpi;
  sentido: SentidoKpi;
  meta: number | null;
  /** Línea base: antes de la fecha de implantación. */
  antes: number | null;
  /** Desde la fecha de implantación. */
  despues: number | null;
  variacionPct: number | null;
  /** Positivo = mejoró. */
  mejoraPct: number | null;
}

export interface DashboardResumen {
  fechaImplantacion: string;
  kpis: KpiComparativo[];
  solicitudesPorEstado: { estado: string; total: number }[];
  quiebresAbiertos: number;
  solicitudesVencidas: number;
  tendenciaSemanal: { semana: string; cicloHoras: number | null; quiebres: number }[];
}

export interface Paginado<T> {
  datos: T[];
  total: number;
  pagina: number;
  porPagina: number;
}
