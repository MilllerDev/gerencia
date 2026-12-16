import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { KPIS, variacionKpi, type CodigoKpi, type KpiComparativo } from '@plaza/shared';
import { PrismaService } from '../../prisma/prisma.service.js';

export type ValoresKpi = Record<CodigoKpi, number | null>;

const MS_SEMANA = 7 * 24 * 3_600_000;

/**
 * Módulo 6. Calcula los KPIs con SQL sobre las marcas de tiempo de las solicitudes
 * y actividades. Las fórmulas están documentadas en packages/shared/src/kpis.ts.
 */
@Injectable()
export class IndicatorsService {
  private readonly logger = new Logger(IndicatorsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async calcular(desde: Date, hasta: Date): Promise<ValoresKpi> {
    const [s] = await this.prisma.$queryRaw<
      { tcr: number | null; tap: number | null; sla: number | null; trq: number | null; quiebres: number; ret: number | null }[]
    >`
      SELECT
        (AVG(EXTRACT(EPOCH FROM (cerrada_at - enviada_at)) / 3600)
          FILTER (WHERE tipo IN ('REPOSICION', 'QUIEBRE') AND cerrada_at IS NOT NULL))::float8 AS tcr,
        (AVG(EXTRACT(EPOCH FROM (decidida_at - enviada_at)) / 3600)
          FILTER (WHERE decidida_at IS NOT NULL))::float8 AS tap,
        (100.0 * COUNT(*) FILTER (WHERE cerrada_at IS NOT NULL AND cerrada_at <= fecha_limite)
          / NULLIF(COUNT(*) FILTER (WHERE cerrada_at IS NOT NULL), 0))::float8 AS sla,
        (AVG(EXTRACT(EPOCH FROM (cerrada_at - enviada_at)) / 3600)
          FILTER (WHERE tipo = 'QUIEBRE' AND cerrada_at IS NOT NULL))::float8 AS trq,
        (COUNT(*) FILTER (WHERE tipo = 'QUIEBRE'))::int AS quiebres,
        (100.0 * COUNT(*) FILTER (WHERE veces_observada > 0) / NULLIF(COUNT(*), 0))::float8 AS ret
      FROM solicitudes
      WHERE enviada_at >= ${desde} AND enviada_at < ${hasta}`;

    const [d] = await this.prisma.$queryRaw<{ fr: number | null; mermas: number | null }[]>`
      SELECT
        (100.0 * SUM(d.cantidad_atendida) FILTER (WHERE s.tipo IN ('REPOSICION', 'QUIEBRE') AND s.atendida_at IS NOT NULL)
          / NULLIF(SUM(d.cantidad_solicitada) FILTER (WHERE s.tipo IN ('REPOSICION', 'QUIEBRE') AND s.atendida_at IS NOT NULL), 0))::float8 AS fr,
        (SUM(d.cantidad_solicitada * d.costo_unitario)
          FILTER (WHERE s.tipo = 'MERMA' AND s.estado IN ('APROBADA', 'EN_ATENCION', 'ATENDIDA', 'CERRADA')))::float8 AS mermas
      FROM detalles_solicitud d
      JOIN solicitudes s ON s.id = d.solicitud_id
      WHERE s.enviada_at >= ${desde} AND s.enviada_at < ${hasta}`;

    const [a] = await this.prisma.$queryRaw<{ act: number | null }[]>`
      SELECT (100.0 * COUNT(*) FILTER (WHERE fecha_fin_real <= fecha_fin_plan) / NULLIF(COUNT(*), 0))::float8 AS act
      FROM actividades
      WHERE estado = 'COMPLETADA' AND fecha_fin_plan >= ${desde} AND fecha_fin_plan < ${hasta}`;

    const tiendas = await this.prisma.tienda.count();
    const semanas = Math.max((hasta.getTime() - desde.getTime()) / MS_SEMANA, 1 / 7);

    return {
      TCR: s?.tcr ?? null,
      TAP: s?.tap ?? null,
      SLA: s?.sla ?? null,
      TRQ: s?.trq ?? null,
      QPS: tiendas ? (s?.quiebres ?? 0) / tiendas / semanas : null,
      FR: d?.fr ?? null,
      MER: (d?.mermas ?? 0) / semanas,
      RET: s?.ret ?? null,
      ACT: a?.act ?? null,
    };
  }

  /** Fecha que separa la línea base (antes) del período con sistema (después). */
  async fechaImplantacion(): Promise<Date> {
    const c = await this.prisma.configuracion.findUnique({ where: { clave: 'fecha_implantacion' } });
    return c ? new Date(c.valor) : new Date();
  }

  async comparativo(): Promise<{ fechaImplantacion: Date; kpis: KpiComparativo[] }> {
    const fecha = await this.fechaImplantacion();
    const primera = await this.prisma.solicitud.findFirst({ where: { enviadaAt: { not: null } }, orderBy: { enviadaAt: 'asc' } });
    const inicio = primera?.enviadaAt && primera.enviadaAt < fecha ? primera.enviadaAt : new Date(fecha.getTime() - 8 * MS_SEMANA);

    const [antes, despues] = await Promise.all([this.calcular(inicio, fecha), this.calcular(fecha, new Date())]);
    const kpis = KPIS.map((k) => ({
      codigo: k.codigo,
      nombre: k.nombre,
      unidad: k.unidad,
      sentido: k.sentido,
      meta: k.meta,
      antes: antes[k.codigo],
      despues: despues[k.codigo],
      ...variacionKpi(antes[k.codigo], despues[k.codigo], k.sentido),
    }));
    return { fechaImplantacion: fecha, kpis };
  }

  /** Cada lunes a la 1:00 guarda los KPIs de la semana anterior (histórico para reportes). */
  @Cron('0 1 * * 1')
  async guardarMedicionSemanal() {
    const hasta = new Date();
    hasta.setHours(0, 0, 0, 0);
    const desde = new Date(hasta.getTime() - MS_SEMANA);
    const valores = await this.calcular(desde, hasta);
    await this.prisma.$transaction([
      this.prisma.medicion.deleteMany({ where: { periodoInicio: desde, periodoFin: hasta, tiendaId: null } }),
      this.prisma.medicion.createMany({
        data: Object.entries(valores).map(([kpi, valor]) => ({ kpi, periodoInicio: desde, periodoFin: hasta, valor })),
      }),
    ]);
    this.logger.log(`Mediciones guardadas para ${desde.toISOString().slice(0, 10)}`);
  }
}
