import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ESTADOS_FINALES, type DashboardResumen } from '@plaza/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { IndicatorsModule } from '../indicators/indicators.module.js';
import { IndicatorsService } from '../indicators/indicators.service.js';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly indicadores: IndicatorsService,
  ) {}

  async resumen(): Promise<DashboardResumen> {
    const ahora = new Date();
    const abiertas = { estado: { notIn: [...ESTADOS_FINALES] } };

    const [comparativo, porEstado, quiebresAbiertos, solicitudesVencidas, tendencia] = await Promise.all([
      this.indicadores.comparativo(),
      this.prisma.solicitud.groupBy({ by: ['estado'], _count: { _all: true }, orderBy: { estado: 'asc' } }),
      this.prisma.solicitud.count({ where: { ...abiertas, tipo: 'QUIEBRE', NOT: { estado: 'BORRADOR' } } }),
      this.prisma.solicitud.count({ where: { ...abiertas, NOT: { estado: 'BORRADOR' }, fechaLimite: { lt: ahora } } }),
      this.prisma.$queryRaw<{ semana: Date; ciclo_horas: number | null; quiebres: number }[]>`
        SELECT date_trunc('week', enviada_at) AS semana,
               (AVG(EXTRACT(EPOCH FROM (cerrada_at - enviada_at)) / 3600)
                 FILTER (WHERE tipo IN ('REPOSICION', 'QUIEBRE') AND cerrada_at IS NOT NULL))::float8 AS ciclo_horas,
               (COUNT(*) FILTER (WHERE tipo = 'QUIEBRE'))::int AS quiebres
        FROM solicitudes
        WHERE enviada_at >= NOW() - INTERVAL '12 weeks'
        GROUP BY 1
        ORDER BY 1`,
    ]);

    return {
      fechaImplantacion: comparativo.fechaImplantacion.toISOString(),
      kpis: comparativo.kpis,
      solicitudesPorEstado: porEstado.map((e) => ({ estado: e.estado, total: e._count._all })),
      quiebresAbiertos,
      solicitudesVencidas,
      tendenciaSemanal: tendencia.map((t) => ({
        semana: t.semana.toISOString().slice(0, 10),
        cicloHoras: t.ciclo_horas,
        quiebres: t.quiebres,
      })),
    };
  }
}

@ApiTags('8. Panel de control')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  resumen() {
    return this.dashboard.resumen();
  }
}

@Module({
  imports: [IndicatorsModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
