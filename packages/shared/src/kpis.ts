/**
 * Catálogo de indicadores (módulo 6). La API los calcula con SQL y la web los
 * muestra con estas mismas definiciones, unidades y metas.
 * Las metas son supuestos del proyecto: se validan con la empresa.
 */

export type SentidoKpi = 'MAYOR_MEJOR' | 'MENOR_MEJOR';
export type UnidadKpi = 'HORAS' | 'PORCENTAJE' | 'CANTIDAD' | 'SOLES';

export interface DefinicionKpi {
  codigo: string;
  nombre: string;
  problema: string;
  formula: string;
  unidad: UnidadKpi;
  sentido: SentidoKpi;
  meta: number | null;
}

export const KPIS = [
  {
    codigo: 'TCR',
    nombre: 'Tiempo de ciclo de reposición',
    problema: 'Retrasos en el abastecimiento',
    formula: 'Σ(cierre − envío) / n, pedidos de reposición y quiebres cerrados',
    unidad: 'HORAS',
    sentido: 'MENOR_MEJOR',
    meta: 48,
  },
  {
    codigo: 'TAP',
    nombre: 'Tiempo promedio de aprobación',
    problema: 'Retrasos en el abastecimiento',
    formula: 'Σ(decisión final − envío) / n',
    unidad: 'HORAS',
    sentido: 'MENOR_MEJOR',
    meta: 8,
  },
  {
    codigo: 'SLA',
    nombre: 'Cumplimiento de SLA',
    problema: 'Retrasos en el abastecimiento',
    formula: 'solicitudes cerradas dentro del plazo / solicitudes cerradas × 100',
    unidad: 'PORCENTAJE',
    sentido: 'MAYOR_MEJOR',
    meta: 85,
  },
  {
    codigo: 'TRQ',
    nombre: 'Tiempo de resolución de quiebres',
    problema: 'Faltante de mercadería',
    formula: 'Σ(cierre − envío) / n, solo quiebres',
    unidad: 'HORAS',
    sentido: 'MENOR_MEJOR',
    meta: 24,
  },
  {
    codigo: 'QPS',
    nombre: 'Quiebres por tienda y semana',
    problema: 'Faltante de mercadería',
    formula: 'quiebres reportados / tiendas / semanas',
    unidad: 'CANTIDAD',
    sentido: 'MENOR_MEJOR',
    meta: 1,
  },
  {
    codigo: 'FR',
    nombre: 'Nivel de servicio del CD (fill rate)',
    problema: 'Faltante de mercadería',
    formula: 'unidades atendidas / unidades solicitadas × 100',
    unidad: 'PORCENTAJE',
    sentido: 'MAYOR_MEJOR',
    meta: 95,
  },
  {
    codigo: 'MER',
    nombre: 'Valor de mermas por semana',
    problema: 'Exceso de mercadería e informes manuales',
    formula: 'Σ(cantidad × costo) de bajas aprobadas / semanas',
    unidad: 'SOLES',
    sentido: 'MENOR_MEJOR',
    meta: null,
  },
  {
    codigo: 'RET',
    nombre: 'Tasa de retrabajo',
    problema: 'Calidad del proceso',
    formula: 'solicitudes observadas al menos una vez / enviadas × 100',
    unidad: 'PORCENTAJE',
    sentido: 'MENOR_MEJOR',
    meta: 10,
  },
  {
    codigo: 'ACT',
    nombre: 'Actividades a tiempo',
    problema: 'Productividad',
    formula: 'actividades completadas hasta su fecha planificada / completadas × 100',
    unidad: 'PORCENTAJE',
    sentido: 'MAYOR_MEJOR',
    meta: 90,
  },
] as const satisfies readonly DefinicionKpi[];

export type CodigoKpi = (typeof KPIS)[number]['codigo'];

export const MS_POR_HORA = 3_600_000;

export function horasEntre(desde: Date, hasta: Date): number {
  return (hasta.getTime() - desde.getTime()) / MS_POR_HORA;
}

export function porcentaje(parte: number, total: number): number | null {
  return total === 0 ? null : (parte / total) * 100;
}

/**
 * Variación de un KPI entre la línea base y el período con sistema.
 * `mejora` es positiva cuando el indicador va en el sentido deseado.
 */
export function variacionKpi(
  antes: number | null,
  despues: number | null,
  sentido: SentidoKpi,
): { variacionPct: number | null; mejoraPct: number | null } {
  if (antes === null || despues === null || antes === 0) {
    return { variacionPct: null, mejoraPct: null };
  }
  const variacionPct = ((despues - antes) / Math.abs(antes)) * 100;
  return { variacionPct, mejoraPct: sentido === 'MENOR_MEJOR' ? -variacionPct : variacionPct };
}

export function formatearKpi(valor: number | null, unidad: UnidadKpi): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  switch (unidad) {
    case 'HORAS':
      return `${valor.toFixed(1)} h`;
    case 'PORCENTAJE':
      return `${valor.toFixed(1)} %`;
    case 'SOLES':
      return `S/ ${valor.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;
    case 'CANTIDAD':
      return valor.toFixed(2);
  }
}
