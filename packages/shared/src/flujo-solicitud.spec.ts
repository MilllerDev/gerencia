import { describe, expect, it } from 'vitest';
import { accionesDisponibles, aplicarAccion, nivelesAprobacion, type ContextoFlujo } from './flujo-solicitud.js';
import { variacionKpi } from './kpis.js';

const base: ContextoFlujo = {
  estado: 'ENVIADA',
  tipo: 'REPOSICION',
  rolAprobadorActual: 'SUPERVISOR_ZONAL',
  esSolicitante: false,
  rolUsuario: 'SUPERVISOR_ZONAL',
};

describe('flujo de solicitudes', () => {
  it('el aprobador del nivel actual puede aprobar, observar o rechazar', () => {
    expect(accionesDisponibles(base)).toEqual(['APROBAR', 'OBSERVAR', 'RECHAZAR']);
  });

  it('otro rol no puede aprobar', () => {
    const r = aplicarAccion({ ...base, rolUsuario: 'ALMACENERO' }, 'APROBAR');
    expect(r.ok).toBe(false);
  });

  it('observar exige comentario', () => {
    expect(aplicarAccion(base, 'OBSERVAR').ok).toBe(false);
    expect(aplicarAccion(base, 'OBSERVAR', { comentario: 'Falta cantidad' })).toEqual({
      ok: true,
      estadoNuevo: 'OBSERVADA',
      avanzaNivel: false,
    });
  });

  it('si quedan niveles, aprobar mantiene la solicitud en ENVIADA', () => {
    expect(aplicarAccion(base, 'APROBAR', { quedanNiveles: true })).toEqual({
      ok: true,
      estadoNuevo: 'ENVIADA',
      avanzaNivel: true,
    });
  });

  it('el solicitante confirma la recepción y cierra', () => {
    const ctx: ContextoFlujo = { ...base, estado: 'ATENDIDA', esSolicitante: true, rolUsuario: 'ENCARGADO_TIENDA', rolAprobadorActual: null };
    expect(accionesDisponibles(ctx)).toEqual(['CONFIRMAR_RECEPCION']);
  });

  it('compras grandes requieren también a gerencia', () => {
    expect(nivelesAprobacion('COMPRA', 1000)).toEqual(['JEFE_COMPRAS']);
    expect(nivelesAprobacion('COMPRA', 20000)).toEqual(['JEFE_COMPRAS', 'GERENTE']);
  });
});

describe('variación de KPIs', () => {
  it('bajar un tiempo es mejora positiva', () => {
    expect(variacionKpi(100, 40, 'MENOR_MEJOR')).toEqual({ variacionPct: -60, mejoraPct: 60 });
  });
});
