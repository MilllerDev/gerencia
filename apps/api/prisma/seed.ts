/**
 * Datos de demostración del sistema.
 *
 * TODO LO QUE CREA ESTE SCRIPT ES FICTICIO: tiendas, personas, proveedores, productos
 * y solicitudes son ilustrativos y deben declararse como datos simulados en la
 * sustentación. Reemplazarlos por datos reales cuando la empresa los entregue.
 *
 * Genera 12 semanas de solicitudes:
 *  - 8 semanas ANTES de la fecha de implantación (línea base, origen HISTORICO), con
 *    los tiempos largos, observaciones y quiebres que describen las tesis;
 *  - 4 semanas DESPUÉS (origen SISTEMA), con el proceso ordenado por el sistema.
 * El panel compara ambos períodos.
 *
 * Contraseña de todos los usuarios de prueba: Plaza2026!
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  MS_POR_HORA,
  nivelesAprobacion,
  PRIORIDAD_POR_DEFECTO,
  SLA_HORAS,
  type EstadoSolicitud,
  type Rol,
  type TipoSolicitud,
} from '@plaza/shared';
import { hashPassword } from '../src/common/password.js';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const PASSWORD_DEMO = 'Plaza2026!';
const DIAS_ANTES = 56;
const DIAS_DESPUES = 28;
const MS_DIA = 24 * MS_POR_HORA;

// ───────── Aleatoriedad reproducible: misma semilla, mismos datos ─────────
let semilla = 20261215;
function azar(): number {
  semilla |= 0;
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (min: number, max: number) => min + azar() * (max - min);
const entero = (min: number, max: number) => Math.floor(entre(min, max + 1));
const elegir = <T>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)]!;
const sumarHoras = (f: Date, h: number) => new Date(f.getTime() + h * MS_POR_HORA);

// ───────── Catálogos ─────────
/**
 * 33 tiendas repartidas según la cobertura del informe de arquitectura: de sus 36
 * establecimientos se descuentan el centro de distribución, el de acopio y las oficinas
 * (supuesto: los tres están en Huacho). La agrupación en 5 zonas es ficticia.
 * Cada tienda: [provincia, distrito o localidad, cantidad].
 */
const ZONAS = [
  { nombre: 'Huacho', tiendas: [['Huaura', 'Huacho', 10]] },
  { nombre: 'Huacho y alrededores', tiendas: [['Huaura', 'Santa María', 3], ['Huaura', 'Hualmay', 2], ['Huaura', 'Carquín', 1]] },
  { nombre: 'Huaura, Sayán y Végueta', tiendas: [['Huaura', 'Huaura', 3], ['Huaura', 'Sayán', 2], ['Huaura', 'Végueta', 1]] },
  { nombre: 'Barranca y Áncash', tiendas: [['Barranca', 'Barranca', 3], ['Barranca', 'Paramonga', 1], ['Barranca', 'Supe Puerto', 1], ['Casma', 'Casma', 1], ['Huarmey', 'Huarmey', 1]] },
  { nombre: 'Huaral y Oyón', tiendas: [['Huaral', 'Chancay', 2], ['Huaral', 'Huaral', 1], ['Oyón', 'Churín', 1]] },
] as const;

const PRODUCTOS: Record<string, [string, number, boolean][]> = {
  Abarrotes: [['Arroz extra 5 kg', 21.5, false], ['Azúcar rubia 1 kg', 3.9, false], ['Aceite vegetal 1 L', 8.7, false], ['Fideo spaghetti 500 g', 3.1, false], ['Atún en lata 170 g', 5.4, false]],
  Lácteos: [['Leche evaporada 400 g', 3.8, true], ['Yogur bebible 1 L', 6.9, true], ['Queso fresco 500 g', 11.5, true], ['Mantequilla 200 g', 7.2, true], ['Leche fresca 1 L', 4.6, true]],
  Bebidas: [['Agua mineral 625 ml', 1.3, false], ['Gaseosa 1.5 L', 5.2, false], ['Jugo de naranja 1 L', 4.8, false], ['Bebida rehidratante 500 ml', 2.6, false], ['Cerveza lata 355 ml', 3.4, false]],
  Limpieza: [['Detergente 900 g', 9.6, false], ['Lejía 1 L', 2.9, false], ['Lavavajilla pasta 500 g', 4.1, false], ['Papel higiénico x4', 6.3, false], ['Desinfectante 900 ml', 5.7, false]],
  'Cuidado personal': [['Champú 400 ml', 12.4, false], ['Jabón de tocador x3', 6.8, false], ['Pasta dental 90 g', 4.5, false], ['Desodorante 150 ml', 11.2, false], ['Pañales talla G x30', 34.9, false]],
  'Frutas y verduras': [['Plátano de seda kg', 3.2, true], ['Papa amarilla kg', 3.6, true], ['Tomate kg', 3.0, true], ['Cebolla roja kg', 2.4, true], ['Limón kg', 4.1, true]],
  'Carnes y embutidos': [['Pollo entero kg', 9.8, true], ['Huevos x15', 8.9, true], ['Hot dog 500 g', 7.6, true], ['Jamonada 250 g', 6.1, true], ['Carne molida kg', 21.0, true]],
  Panadería: [['Pan francés x10', 2.5, true], ['Pan de molde 600 g', 7.4, true], ['Galletas de soda x6', 3.3, false], ['Queque de vainilla', 9.5, true], ['Tostadas 200 g', 4.2, false]],
};

/** Los 14 procesos del mapa de procesos del informe (sección 9.2). APOYO = "Soporte". */
const PROCESOS = [
  { codigo: 'P-PLA', nombre: 'Planeamiento y expansión', tipo: 'ESTRATEGICO', dueno: 'gerente', objetivo: 'Decidir aperturas, formatos y zonas.' },
  { codigo: 'P-CAT', nombre: 'Gestión por categorías', tipo: 'ESTRATEGICO', dueno: 'categorias', objetivo: 'Definir surtido, precios, planogramas y exhibición por categoría.' },
  { codigo: 'P-MKT', nombre: 'Marketing y comunicación', tipo: 'ESTRATEGICO', dueno: 'gerente', objetivo: 'Gestionar promociones, redes sociales e imagen de marca.' },
  { codigo: 'P-COM', nombre: 'Compras y negociación', tipo: 'OPERATIVO', dueno: 'compras', slaHoras: SLA_HORAS.COMPRA, objetivo: 'Seleccionar proveedores, negociar y emitir pedidos.' },
  { codigo: 'P-ALM', nombre: 'Recepción y almacenamiento', tipo: 'OPERATIVO', dueno: 'cd', objetivo: 'Recibir, verificar y ubicar la mercadería en el centro de distribución.' },
  { codigo: 'P-ACO', nombre: 'Acopio y producción de perecibles', tipo: 'OPERATIVO', dueno: 'cd', objetivo: 'Recibir, seleccionar, cortar, empacar y despachar productos frescos manteniendo la cadena de frío.' },
  { codigo: 'P-DIS', nombre: 'Distribución a tiendas', tipo: 'OPERATIVO', dueno: 'cd', slaHoras: SLA_HORAS.REPOSICION, objetivo: 'Preparar los pedidos de reposición y transportarlos a cada tienda.' },
  { codigo: 'P-OPT', nombre: 'Operación de tienda', tipo: 'OPERATIVO', dueno: 'gerente', slaHoras: SLA_HORAS.MERMA, objetivo: 'Reponer góndolas, exhibir y controlar vencimientos y mermas.' },
  { codigo: 'P-VEN', nombre: 'Venta y cobro en caja', tipo: 'OPERATIVO', dueno: 'gerente', objetivo: 'Registrar la venta, cobrar y emitir boleta o factura electrónica.' },
  { codigo: 'P-WSP', nombre: 'Pedidos por WhatsApp y delivery', tipo: 'OPERATIVO', dueno: 'gerente', objetivo: 'Tomar pedidos por el catálogo de WhatsApp y entregarlos a domicilio.' },
  { codigo: 'P-INV', nombre: 'Control de inventarios', tipo: 'APOYO', dueno: 'inventarios', objetivo: 'Llevar conteos, kardex e informes de stock, quiebres, mermas y productos sin rotación.' },
  { codigo: 'P-CON', nombre: 'Contabilidad y tesorería', tipo: 'APOYO', dueno: 'gerente', objetivo: 'Llevar el registro contable, los pagos, los arqueos y las obligaciones tributarias.' },
  { codigo: 'P-GH', nombre: 'Gestión humana', tipo: 'APOYO', dueno: 'gerente', objetivo: 'Reclutar, capacitar y administrar la planilla del personal.' },
  { codigo: 'P-TIC', nombre: 'Tecnología de información', tipo: 'APOYO', dueno: 'admin', objetivo: 'Dar soporte a las cajas, los sistemas y las comunicaciones.' },
] as const;

const PLANTILLAS: Record<string, [string, Rol, number][]> = {
  'P-DIS': [['Preparar pedido (picking)', 'ALMACENERO', 6], ['Despachar a tienda', 'ALMACENERO', 4], ['Transporte y entrega en tienda', 'ALMACENERO', 12]],
  'P-COM': [['Cotizar con proveedores', 'JEFE_COMPRAS', 24], ['Emitir orden de compra', 'JEFE_COMPRAS', 8], ['Recibir mercadería en el CD', 'JEFE_CD', 48]],
  'P-OPT': [['Retirar producto de góndola', 'ENCARGADO_TIENDA', 4], ['Registrar baja y evidencia', 'ENCARGADO_TIENDA', 4], ['Actualizar kardex e informe de mermas', 'AUXILIAR_INVENTARIOS', 4]],
};

/** Parámetros de tiempo (horas) por período: así se ve la mejora en el panel. */
const PERFIL = {
  antes: {
    tasaDiaria: { REPOSICION: 0.36, QUIEBRE: 0.36, MERMA: 0.1 },
    aprobacion: { REPOSICION: [4, 30], QUIEBRE: [2, 14], MERMA: [8, 40], COMPRA: [12, 60] },
    atencion: { REPOSICION: [20, 70], QUIEBRE: [8, 40], MERMA: [12, 48], COMPRA: [48, 140] },
    probObservada: 0.3,
    probRechazo: 0.06,
    atendido: [0.7, 0.92],
    factorActividad: [0.7, 1.6],
  },
  despues: {
    tasaDiaria: { REPOSICION: 0.36, QUIEBRE: 0.15, MERMA: 0.06 },
    aprobacion: { REPOSICION: [1, 8], QUIEBRE: [0.5, 3], MERMA: [2, 10], COMPRA: [4, 24] },
    atencion: { REPOSICION: [16, 46], QUIEBRE: [6, 24], MERMA: [4, 16], COMPRA: [48, 110] },
    probObservada: 0.08,
    probRechazo: 0.04,
    atendido: [0.92, 1],
    factorActividad: [0.6, 1.08],
  },
} as const;

async function limpiar() {
  const tablas = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const lista = tablas.map((t) => `"${t.tablename}"`).join(', ');
  if (lista) await prisma.$executeRawUnsafe(`TRUNCATE ${lista} RESTART IDENTITY CASCADE`);
}

async function main() {
  console.log('Limpiando base de datos…');
  await limpiar();

  const ahora = new Date();
  const hoy = new Date(ahora);
  hoy.setHours(0, 0, 0, 0);
  const fechaImplantacion = new Date(hoy.getTime() - DIAS_DESPUES * MS_DIA);

  await prisma.configuracion.createMany({
    data: [
      { clave: 'fecha_implantacion', valor: fechaImplantacion.toISOString(), descripcion: 'Separa la línea base (antes) del período con sistema (después)' },
      { clave: 'datos_simulados', valor: 'true', descripcion: 'Los datos actuales son ficticios, generados por prisma/seed.ts' },
    ],
  });

  // ───────── Organización ─────────
  console.log('Creando zonas, tiendas y usuarios…');
  const passwordHash = await hashPassword(PASSWORD_DEMO);
  const tiendas: { id: number; zonaId: number; encargadoId: number }[] = [];
  const supervisorDeZona = new Map<number, number>();
  let nTienda = 0;

  for (const [iz, z] of ZONAS.entries()) {
    const zona = await prisma.zona.create({ data: { nombre: z.nombre } });
    const sup = await prisma.usuario.create({
      data: { nombre: `Supervisor zona ${iz + 1}`, email: `supervisor${iz + 1}@plaza.test`, passwordHash, rol: 'SUPERVISOR_ZONAL', zonaId: zona.id },
    });
    supervisorDeZona.set(zona.id, sup.id);
    for (const [provincia, distrito, cantidad] of z.tiendas) {
      for (let i = 0; i < cantidad; i++) {
        nTienda++;
        const codigo = `T${String(nTienda).padStart(2, '0')}`;
        const tienda = await prisma.tienda.create({
          data: { codigo, nombre: `Plaza ${distrito} ${codigo}`, provincia, zonaId: zona.id },
        });
        const enc = await prisma.usuario.create({
          data: { nombre: `Encargado ${codigo}`, email: `tienda${String(nTienda).padStart(2, '0')}@plaza.test`, passwordHash, rol: 'ENCARGADO_TIENDA', tiendaId: tienda.id },
        });
        tiendas.push({ id: tienda.id, zonaId: zona.id, encargadoId: enc.id });
      }
    }
  }

  const unicos: [string, string, Rol][] = [
    ['admin', 'Administrador del sistema', 'ADMIN'],
    ['gerente', 'Gerente general', 'GERENTE'],
    ['comite', 'Comité de TI', 'COMITE'],
    ['categorias', 'Jefe de categorías', 'JEFE_CATEGORIAS'],
    ['compras', 'Jefe de compras', 'JEFE_COMPRAS'],
    ['cd', 'Jefe del centro de distribución', 'JEFE_CD'],
    ['inventarios', 'Auxiliar de inventarios', 'AUXILIAR_INVENTARIOS'],
  ];
  const u: Record<string, number> = {};
  for (const [clave, nombre, rol] of unicos) {
    u[clave] = (await prisma.usuario.create({ data: { nombre, email: `${clave}@plaza.test`, passwordHash, rol } })).id;
  }
  const almaceneros: number[] = [];
  for (let i = 1; i <= 4; i++) {
    almaceneros.push((await prisma.usuario.create({ data: { nombre: `Almacenero ${i}`, email: `almacen${i}@plaza.test`, passwordHash, rol: 'ALMACENERO' } })).id);
  }

  // ───────── Catálogo ─────────
  console.log('Creando catálogo…');
  const productos: { id: number; costo: number; categoria: string; perecible: boolean }[] = [];
  let nSku = 0;
  for (const [categoria, items] of Object.entries(PRODUCTOS)) {
    const cat = await prisma.categoria.create({ data: { nombre: categoria } });
    for (const [nombre, costo, perecible] of items) {
      nSku++;
      const p = await prisma.producto.create({
        data: { sku: `SKU-${String(nSku).padStart(4, '0')}`, nombre, costo, perecible, categoriaId: cat.id },
      });
      productos.push({ id: p.id, costo, categoria, perecible });
    }
  }
  const proveedores: number[] = [];
  for (let i = 1; i <= 8; i++) {
    const p = await prisma.proveedor.create({
      data: { ruc: `2060000${String(i).padStart(4, '0')}`, razonSocial: `Proveedor Demo ${i} S.A.C.`, contacto: `Contacto ${i}`, telefono: `9000000${String(i).padStart(2, '0')}` },
    });
    proveedores.push(p.id);
  }

  // ───────── Procesos ─────────
  console.log('Creando procesos y plantillas…');
  const procesoId: Record<string, number> = {};
  for (const p of PROCESOS) {
    const creado = await prisma.proceso.create({
      data: {
        codigo: p.codigo,
        nombre: p.nombre,
        tipo: p.tipo,
        objetivo: p.objetivo,
        slaHoras: 'slaHoras' in p ? p.slaHoras : null,
        duenoId: u[p.dueno],
        plantillas: { create: (PLANTILLAS[p.codigo] ?? []).map(([nombre, rolResponsable, duracionHoras], i) => ({ orden: i + 1, nombre, rolResponsable, duracionHoras })) },
      },
    });
    procesoId[p.codigo] = creado.id;
  }
  const PROCESO_POR_TIPO: Record<TipoSolicitud, string> = { REPOSICION: 'P-DIS', QUIEBRE: 'P-DIS', COMPRA: 'P-COM', MERMA: 'P-OPT' };
  const PREFIJO: Record<TipoSolicitud, string> = { REPOSICION: 'REP', QUIEBRE: 'QUI', COMPRA: 'COM', MERMA: 'MER' };

  // ───────── Solicitudes simuladas ─────────
  console.log('Generando 12 semanas de solicitudes simuladas…');
  const solicitudes: Prisma.SolicitudCreateManyInput[] = [];
  const detalles: Prisma.DetalleSolicitudCreateManyInput[] = [];
  const aprobaciones: Prisma.AprobacionCreateManyInput[] = [];
  const actividades: Prisma.ActividadCreateManyInput[] = [];
  const historial: Prisma.HistorialEstadoCreateManyInput[] = [];
  let id = 0;

  const aprobadorPara = (rol: Rol, zonaId: number | null) =>
    rol === 'SUPERVISOR_ZONAL' ? supervisorDeZona.get(zonaId!)! : rol === 'JEFE_CD' ? u.cd! : rol === 'JEFE_COMPRAS' ? u.compras! : rol === 'GERENTE' ? u.gerente! : u.categorias!;
  const responsablePara = (rol: Rol, solicitanteId: number) =>
    rol === 'ALMACENERO' ? elegir(almaceneros) : rol === 'ENCARGADO_TIENDA' ? solicitanteId : rol === 'JEFE_COMPRAS' ? u.compras! : rol === 'AUXILIAR_INVENTARIOS' ? u.inventarios! : u.cd!;

  function generar(tipo: TipoSolicitud, enviadaAt: Date, tienda: (typeof tiendas)[number] | null) {
    if (enviadaAt > ahora) return;
    id++;
    const p = enviadaAt < fechaImplantacion ? PERFIL.antes : PERFIL.despues;
    const solicitanteId = tienda?.encargadoId ?? u.cd!;
    const zonaId = tienda?.zonaId ?? null;

    // Productos según el tipo
    const candidatos = tipo === 'MERMA' ? productos.filter((x) => x.perecible) : productos;
    const items = Array.from({ length: entero(1, tipo === 'COMPRA' ? 5 : 4) }, () => elegir(candidatos));
    const unicosItems = [...new Map(items.map((i) => [i.id, i])).values()];
    const lineas = unicosItems.map((prod) => ({ prod, cantidad: tipo === 'COMPRA' ? entero(100, 600) : tipo === 'MERMA' ? entero(2, 20) : entero(6, 48) }));
    const monto = lineas.reduce((t, l) => t + l.cantidad * l.prod.costo, 0);

    // Línea de tiempo
    const observada = azar() < p.probObservada;
    const rechazada = azar() < p.probRechazo;
    const [amin, amax] = p.aprobacion[tipo];
    const horasAprob = entre(amin, amax) + (observada ? entre(amin, amax) : 0);
    const decididaAt = sumarHoras(enviadaAt, horasAprob);
    const [tmin, tmax] = p.atencion[tipo];
    const horasAtencion = entre(tmin, tmax);
    const atendidaAt = sumarHoras(decididaAt, horasAtencion * 0.85);
    const cerradaAt = sumarHoras(decididaAt, horasAtencion);

    let estado: EstadoSolicitud;
    if (decididaAt > ahora) estado = 'ENVIADA';
    else if (rechazada) estado = 'RECHAZADA';
    else if (atendidaAt > ahora) estado = decididaAt.getTime() + 2 * MS_POR_HORA > ahora.getTime() ? 'APROBADA' : 'EN_ATENCION';
    else if (cerradaAt > ahora) estado = 'ATENDIDA';
    else estado = 'CERRADA';

    const decidida = estado !== 'ENVIADA';
    const atendida = ['ATENDIDA', 'CERRADA'].includes(estado);
    const niveles = nivelesAprobacion(tipo, monto);
    const fillRate = entre(p.atendido[0], p.atendido[1]);

    solicitudes.push({
      id,
      codigo: `${PREFIJO[tipo]}-${String(id).padStart(6, '0')}`,
      tipo,
      estado,
      prioridad: PRIORIDAD_POR_DEFECTO[tipo],
      descripcion:
        tipo === 'QUIEBRE' ? 'Góndola vacía, reposición urgente' : tipo === 'MERMA' ? 'Productos vencidos o dañados para baja' : tipo === 'COMPRA' ? 'Reabastecimiento del CD' : 'Reposición semanal de la tienda',
      montoEstimado: Math.round(monto * 100) / 100,
      origen: enviadaAt < fechaImplantacion ? 'HISTORICO' : 'SISTEMA',
      nivelAprobacion: decidida ? 0 : 1,
      vecesObservada: observada ? 1 : 0,
      procesoId: procesoId[PROCESO_POR_TIPO[tipo]]!,
      tiendaId: tienda?.id ?? null,
      proveedorId: tipo === 'COMPRA' ? elegir(proveedores) : null,
      solicitanteId,
      createdAt: sumarHoras(enviadaAt, -entre(0.1, 1)),
      enviadaAt,
      decididaAt: decidida ? decididaAt : null,
      atendidaAt: atendida ? atendidaAt : null,
      cerradaAt: estado === 'CERRADA' ? cerradaAt : null,
      fechaLimite: sumarHoras(enviadaAt, SLA_HORAS[tipo]),
    });

    for (const l of lineas) {
      detalles.push({
        solicitudId: id,
        productoId: l.prod.id,
        cantidadSolicitada: l.cantidad,
        cantidadAtendida: atendida ? Math.round(l.cantidad * fillRate) : 0,
        costoUnitario: l.prod.costo,
        motivo: tipo === 'MERMA' ? elegir(['VENCIMIENTO', 'VENCIMIENTO', 'DANIO', 'OTRO'] as const) : null,
      });
    }

    // Aprobaciones e historial
    const h = (accion: string, createdAt: Date, usuarioId: number, estadoAnterior: string | null, estadoNuevo: string, comentario?: string) =>
      historial.push({ entidad: 'SOLICITUD', entidadId: id, accion, createdAt, usuarioId, estadoAnterior, estadoNuevo, comentario });
    h('ENVIAR', enviadaAt, solicitanteId, 'BORRADOR', 'ENVIADA');
    if (observada) {
      const obsAt = sumarHoras(enviadaAt, horasAprob * 0.4);
      const aprobador = aprobadorPara(niveles[0]!, zonaId);
      aprobaciones.push({ solicitudId: id, nivel: 1, rolRequerido: niveles[0]!, aprobadorId: aprobador, decision: 'OBSERVAR', comentario: 'Revisar cantidades', decididaAt: obsAt, createdAt: enviadaAt });
      h('OBSERVAR', obsAt, aprobador, 'ENVIADA', 'OBSERVADA', 'Revisar cantidades');
      h('REENVIAR', sumarHoras(obsAt, horasAprob * 0.2), solicitanteId, 'OBSERVADA', 'ENVIADA');
    }
    niveles.forEach((rol, i) => {
      const ultimo = i === niveles.length - 1;
      const aprobador = aprobadorPara(rol, zonaId);
      if (!decidida) {
        aprobaciones.push({ solicitudId: id, nivel: i + 1, rolRequerido: rol, createdAt: enviadaAt });
        return;
      }
      const decision = rechazada && ultimo ? 'RECHAZAR' : 'APROBAR';
      const at = ultimo ? decididaAt : sumarHoras(enviadaAt, horasAprob * 0.7);
      aprobaciones.push({ solicitudId: id, nivel: i + 1, rolRequerido: rol, aprobadorId: aprobador, decision, comentario: decision === 'RECHAZAR' ? 'No corresponde según stock del CD' : null, decididaAt: at, createdAt: enviadaAt });
      if (ultimo) h(decision, at, aprobador, 'ENVIADA', rechazada ? 'RECHAZADA' : 'APROBADA', decision === 'RECHAZAR' ? 'No corresponde según stock del CD' : undefined);
    });

    if (!decidida || rechazada) return;

    // Actividades de la plantilla del proceso
    let inicio = decididaAt;
    for (const [titulo, rol, duracion] of PLANTILLAS[PROCESO_POR_TIPO[tipo]] ?? []) {
      const finPlan = sumarHoras(inicio, duracion);
      const finReal = sumarHoras(inicio, duracion * entre(p.factorActividad[0], p.factorActividad[1]));
      const completada = finReal <= ahora && estado !== 'APROBADA';
      actividades.push({
        titulo,
        procesoId: procesoId[PROCESO_POR_TIPO[tipo]]!,
        solicitudId: id,
        responsableId: responsablePara(rol, solicitanteId),
        origen: enviadaAt < fechaImplantacion ? 'HISTORICO' : 'SISTEMA',
        estado: completada ? 'COMPLETADA' : inicio <= ahora && estado !== 'APROBADA' ? 'EN_CURSO' : 'PENDIENTE',
        fechaInicioPlan: inicio,
        fechaFinPlan: finPlan,
        fechaInicioReal: inicio <= ahora && estado !== 'APROBADA' ? inicio : null,
        fechaFinReal: completada ? finReal : null,
        createdAt: decididaAt,
      });
      inicio = finPlan;
    }
    if (estado !== 'APROBADA') h('INICIAR_ATENCION', sumarHoras(decididaAt, 1), aprobadorPara(tipo === 'COMPRA' ? 'JEFE_COMPRAS' : 'JEFE_CD', zonaId), 'APROBADA', 'EN_ATENCION');
    if (atendida) h('MARCAR_ATENDIDA', atendidaAt, tipo === 'MERMA' ? solicitanteId : tipo === 'COMPRA' ? u.compras! : u.cd!, 'EN_ATENCION', 'ATENDIDA');
    if (estado === 'CERRADA') h('CONFIRMAR_RECEPCION', cerradaAt, solicitanteId, 'ATENDIDA', 'CERRADA');
  }

  const inicio = new Date(hoy.getTime() - (DIAS_ANTES + DIAS_DESPUES) * MS_DIA);
  for (let dia = 0; dia <= DIAS_ANTES + DIAS_DESPUES; dia++) {
    const fecha = new Date(inicio.getTime() + dia * MS_DIA);
    const p = fecha < fechaImplantacion ? PERFIL.antes : PERFIL.despues;
    for (const tienda of tiendas) {
      for (const tipo of ['REPOSICION', 'QUIEBRE', 'MERMA'] as const) {
        if (azar() < p.tasaDiaria[tipo]) generar(tipo, sumarHoras(fecha, entre(7, 21)), tienda);
      }
    }
    if (azar() < 0.9) generar('COMPRA', sumarHoras(fecha, entre(8, 18)), null);
  }

  // Un borrador listo para la demo en vivo (tienda T01 → enviar → supervisor 1 aprueba…)
  id++;
  const t01 = tiendas[0]!;
  const aceite = productos[2]!;
  solicitudes.push({
    id,
    codigo: `QUI-${String(id).padStart(6, '0')}`,
    tipo: 'QUIEBRE',
    estado: 'BORRADOR',
    prioridad: 'URGENTE',
    descripcion: 'Góndola de aceite vacía desde la mañana',
    montoEstimado: aceite.costo * 24,
    procesoId: procesoId['P-DIS']!,
    tiendaId: t01.id,
    solicitanteId: t01.encargadoId,
  });
  detalles.push({ solicitudId: id, productoId: aceite.id, cantidadSolicitada: 24, costoUnitario: aceite.costo });
  historial.push({ entidad: 'SOLICITUD', entidadId: id, accion: 'CREAR', estadoNuevo: 'BORRADOR', usuarioId: t01.encargadoId });

  const enLotes = async <T>(datos: T[], fn: (lote: T[]) => Promise<unknown>) => {
    for (let i = 0; i < datos.length; i += 1000) await fn(datos.slice(i, i + 1000));
  };
  await enLotes(solicitudes, (data) => prisma.solicitud.createMany({ data }));
  await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('solicitudes', 'id'), (SELECT MAX(id) FROM solicitudes))`);
  await enLotes(detalles, (data) => prisma.detalleSolicitud.createMany({ data }));
  await enLotes(aprobaciones, (data) => prisma.aprobacion.createMany({ data }));
  await enLotes(actividades, (data) => prisma.actividad.createMany({ data }));
  await enLotes(historial, (data) => prisma.historialEstado.createMany({ data }));

  console.log(
    `Listo: ${tiendas.length} tiendas, ${solicitudes.length} solicitudes, ${actividades.length} actividades. ` +
      `Implantación simulada: ${fechaImplantacion.toISOString().slice(0, 10)}. Contraseña de prueba: ${PASSWORD_DEMO}`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
