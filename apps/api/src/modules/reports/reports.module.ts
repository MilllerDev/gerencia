import { Controller, Get, Module, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  ESTADO_SOLICITUD_ETIQUETA,
  formatearKpi,
  rangoFechasSchema,
  Rol,
  TIPO_SOLICITUD_ETIQUETA,
} from '@plaza/shared';
import ExcelJS from 'exceljs';
import type { Response } from 'express';
import type { z } from 'zod';
import { Roles } from '../../common/auth.decorators.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { IndicatorsModule } from '../indicators/indicators.module.js';
import { IndicatorsService } from '../indicators/indicators.service.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function enviarLibro(res: Response, libro: ExcelJS.Workbook, nombre: string) {
  res.setHeader('Content-Type', XLSX);
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
  await libro.xlsx.write(res);
  res.end();
}

/** Módulo 7. Reportes de desempeño en Excel. TODO: versión PDF. */
@ApiTags('7. Reportes')
@Controller('reportes')
@Roles(Rol.ADMIN, Rol.GERENTE, Rol.COMITE, Rol.JEFE_CATEGORIAS, Rol.JEFE_COMPRAS, Rol.JEFE_CD, Rol.SUPERVISOR_ZONAL, Rol.AUXILIAR_INVENTARIOS)
export class ReportsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly indicadores: IndicatorsService,
  ) {}

  @Get('kpis.xlsx')
  async kpis(@Res() res: Response) {
    const { fechaImplantacion, kpis } = await this.indicadores.comparativo();
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('Antes vs después');
    hoja.addRow([`Comparativo de indicadores. Fecha de implantación: ${fechaImplantacion.toISOString().slice(0, 10)}`]);
    hoja.addRow([]);
    hoja.addRow(['Código', 'Indicador', 'Antes', 'Después', 'Meta', 'Mejora %']).font = { bold: true };
    for (const k of kpis) {
      hoja.addRow([
        k.codigo,
        k.nombre,
        formatearKpi(k.antes, k.unidad),
        formatearKpi(k.despues, k.unidad),
        formatearKpi(k.meta, k.unidad),
        k.mejoraPct === null ? '—' : Number(k.mejoraPct.toFixed(1)),
      ]);
    }
    hoja.columns.forEach((c, i) => (c.width = i === 1 ? 40 : 14));
    await enviarLibro(res, libro, 'indicadores-antes-despues.xlsx');
  }

  @Get('solicitudes.xlsx')
  async solicitudes(@Query({ schema: rangoFechasSchema }) rango: z.infer<typeof rangoFechasSchema>, @Res() res: Response) {
    const filas = await this.prisma.solicitud.findMany({
      where: { createdAt: { gte: rango.desde, lte: rango.hasta } },
      orderBy: { createdAt: 'asc' },
      include: { tienda: { include: { zona: true } }, solicitante: true },
    });
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('Solicitudes');
    hoja.columns = [
      { header: 'Código', key: 'codigo', width: 14 },
      { header: 'Tipo', key: 'tipo', width: 28 },
      { header: 'Estado', key: 'estado', width: 20 },
      { header: 'Tienda', key: 'tienda', width: 26 },
      { header: 'Zona', key: 'zona', width: 18 },
      { header: 'Solicitante', key: 'solicitante', width: 24 },
      { header: 'Monto (S/)', key: 'monto', width: 12 },
      { header: 'Enviada', key: 'enviada', width: 18 },
      { header: 'Cerrada', key: 'cerrada', width: 18 },
      { header: 'Horas de ciclo', key: 'ciclo', width: 14 },
      { header: 'Dentro de SLA', key: 'sla', width: 14 },
      { header: 'Origen', key: 'origen', width: 12 },
    ];
    hoja.getRow(1).font = { bold: true };
    for (const s of filas) {
      hoja.addRow({
        codigo: s.codigo,
        tipo: TIPO_SOLICITUD_ETIQUETA[s.tipo],
        estado: ESTADO_SOLICITUD_ETIQUETA[s.estado],
        tienda: s.tienda?.nombre ?? '—',
        zona: s.tienda?.zona.nombre ?? '—',
        solicitante: s.solicitante.nombre,
        monto: s.montoEstimado.toNumber(),
        enviada: s.enviadaAt,
        cerrada: s.cerradaAt,
        ciclo: s.enviadaAt && s.cerradaAt ? Number(((s.cerradaAt.getTime() - s.enviadaAt.getTime()) / 3_600_000).toFixed(1)) : null,
        sla: s.cerradaAt && s.fechaLimite ? (s.cerradaAt <= s.fechaLimite ? 'Sí' : 'No') : '—',
        origen: s.origen,
      });
    }
    await enviarLibro(res, libro, 'solicitudes.xlsx');
  }
}

@Module({
  imports: [IndicatorsModule],
  controllers: [ReportsController],
})
export class ReportsModule {}
