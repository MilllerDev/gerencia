import { Controller, Get, Module, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { KPIS, rangoFechasSchema } from '@plaza/shared';
import type { z } from 'zod';
import { PrismaService } from '../../prisma/prisma.service.js';
import { IndicatorsService } from './indicators.service.js';

@ApiTags('6. Indicadores')
@Controller('indicadores')
export class IndicatorsController {
  constructor(
    private readonly indicadores: IndicatorsService,
    private readonly prisma: PrismaService,
  ) {}

  /** Definiciones: fórmula, unidad, meta y problema que mide cada KPI. */
  @Get()
  definiciones() {
    return KPIS;
  }

  /** Valores de los KPIs en un rango (por defecto, últimos 30 días). */
  @Get('calculo')
  async calculo(@Query({ schema: rangoFechasSchema }) rango: z.infer<typeof rangoFechasSchema>) {
    const hasta = rango.hasta ?? new Date();
    const desde = rango.desde ?? new Date(hasta.getTime() - 30 * 24 * 3_600_000);
    return { desde, hasta, valores: await this.indicadores.calcular(desde, hasta) };
  }

  /** Antes vs. después de la fecha de implantación. */
  @Get('comparativo')
  comparativo() {
    return this.indicadores.comparativo();
  }

  /** Mediciones semanales guardadas. */
  @Get('mediciones')
  mediciones() {
    return this.prisma.medicion.findMany({ orderBy: { periodoInicio: 'desc' }, take: 200 });
  }
}

@Module({
  controllers: [IndicatorsController],
  providers: [IndicatorsService],
  exports: [IndicatorsService],
})
export class IndicatorsModule {}
