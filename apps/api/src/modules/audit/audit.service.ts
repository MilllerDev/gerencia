import { Global, Injectable, Module } from '@nestjs/common';
import type { EntidadAuditada, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface RegistroAuditoria {
  entidad: EntidadAuditada;
  entidadId: number;
  accion: string;
  estadoAnterior?: string | null;
  estadoNuevo?: string | null;
  comentario?: string | null;
  usuarioId?: number | null;
}

/**
 * Bitácora de cambios (historial_estados). Cada cambio de estado queda con
 * usuario y hora exacta: es la evidencia de trazabilidad del proceso.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Acepta un cliente de transacción para escribir dentro de la misma transacción. */
  registrar(datos: RegistroAuditoria, tx: Prisma.TransactionClient = this.prisma) {
    return tx.historialEstado.create({ data: datos });
  }

  deEntidad(entidad: EntidadAuditada, entidadId: number) {
    return this.prisma.historialEstado.findMany({
      where: { entidad, entidadId },
      orderBy: { createdAt: 'asc' },
      include: { usuario: { select: { id: true, nombre: true, rol: true } } },
    });
  }
}

@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
