import { Body, Controller, Get, Module, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  accionSolicitudSchema,
  crearSolicitudSchema,
  EstadoSolicitud,
  TipoSolicitud,
  type AccionSolicitudInput,
  type CrearSolicitudInput,
  type UsuarioSesion,
} from '@plaza/shared';
import { z } from 'zod';
import { UsuarioActual } from '../../common/auth.decorators.js';
import { RequestsService, type FiltrosSolicitud } from './requests.service.js';

const filtrosSchema = z.object({
  estado: z.enum(Object.values(EstadoSolicitud) as [EstadoSolicitud]).optional(),
  tipo: z.enum(Object.values(TipoSolicitud) as [TipoSolicitud]).optional(),
});

@ApiTags('4. Solicitudes')
@Controller('solicitudes')
export class RequestsController {
  constructor(private readonly solicitudes: RequestsService) {}

  @Get()
  listar(@UsuarioActual() usuario: UsuarioSesion, @Query({ schema: filtrosSchema }) filtros: FiltrosSolicitud) {
    return this.solicitudes.listar(usuario, filtros);
  }

  @Get(':id')
  detalle(@Param('id', ParseIntPipe) id: number, @UsuarioActual() usuario: UsuarioSesion) {
    return this.solicitudes.detalle(id, usuario);
  }

  @Post()
  crear(@Body({ schema: crearSolicitudSchema }) body: CrearSolicitudInput, @UsuarioActual() usuario: UsuarioSesion) {
    return this.solicitudes.crear(body, usuario);
  }

  /** Enviar, aprobar, observar, rechazar, atender, confirmar recepción… (ver máquina de estados en @plaza/shared). */
  @Post(':id/acciones')
  accion(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: accionSolicitudSchema }) body: AccionSolicitudInput,
    @UsuarioActual() usuario: UsuarioSesion,
  ) {
    return this.solicitudes.ejecutarAccion(id, body, usuario);
  }
}

@Module({
  controllers: [RequestsController],
  providers: [RequestsService],
  exports: [RequestsService],
})
export class RequestsModule {}
