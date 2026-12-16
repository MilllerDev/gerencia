import * as Compartido from '@plaza/shared';
import * as Prisma from '../generated/prisma/enums.js';

/**
 * Los enums viven en dos lugares: schema.prisma (base de datos) y @plaza/shared
 * (web y reglas de negocio). Esta prueba falla si se desincronizan.
 */
const pares = [
  ['Rol', Prisma.Rol, Compartido.Rol],
  ['TipoProceso', Prisma.TipoProceso, Compartido.TipoProceso],
  ['TipoSolicitud', Prisma.TipoSolicitud, Compartido.TipoSolicitud],
  ['EstadoSolicitud', Prisma.EstadoSolicitud, Compartido.EstadoSolicitud],
  ['Prioridad', Prisma.Prioridad, Compartido.Prioridad],
  ['EstadoActividad', Prisma.EstadoActividad, Compartido.EstadoActividad],
  ['MotivoMerma', Prisma.MotivoMerma, Compartido.MotivoMerma],
  ['OrigenDato', Prisma.OrigenDato, Compartido.OrigenDato],
] as const;

describe('enums de Prisma y @plaza/shared', () => {
  it.each(pares)('%s coincide', (_, enPrisma, enShared) => {
    expect(Object.values(enPrisma).sort()).toEqual(Object.values(enShared).sort());
  });
});
