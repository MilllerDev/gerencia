import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, type Observable } from 'rxjs';
import { Prisma } from '../generated/prisma/client.js';

/** Convierte los Decimal de Prisma en number para que la web reciba números, no strings. */
export function decimalesANumero(valor: unknown): unknown {
  if (valor === null || valor === undefined) return valor;
  if (Prisma.Decimal.isDecimal(valor)) return (valor as Prisma.Decimal).toNumber();
  if (valor instanceof Date) return valor;
  if (Array.isArray(valor)) return valor.map(decimalesANumero);
  if (typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, decimalesANumero(v)]));
  }
  return valor;
}

@Injectable()
export class DecimalInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map(decimalesANumero));
  }
}
