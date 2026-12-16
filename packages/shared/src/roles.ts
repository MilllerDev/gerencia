/** Roles del sistema. Los valores coinciden con el enum `Rol` de Prisma. */
export const Rol = {
  ADMIN: 'ADMIN',
  GERENTE: 'GERENTE',
  COMITE: 'COMITE',
  JEFE_CATEGORIAS: 'JEFE_CATEGORIAS',
  JEFE_COMPRAS: 'JEFE_COMPRAS',
  JEFE_CD: 'JEFE_CD',
  SUPERVISOR_ZONAL: 'SUPERVISOR_ZONAL',
  ENCARGADO_TIENDA: 'ENCARGADO_TIENDA',
  ALMACENERO: 'ALMACENERO',
  AUXILIAR_INVENTARIOS: 'AUXILIAR_INVENTARIOS',
} as const;
export type Rol = (typeof Rol)[keyof typeof Rol];

export const ROL_ETIQUETA: Record<Rol, string> = {
  ADMIN: 'Administrador del sistema',
  GERENTE: 'Gerente general',
  COMITE: 'Comité de TI',
  JEFE_CATEGORIAS: 'Jefe de categorías',
  JEFE_COMPRAS: 'Jefe de compras',
  JEFE_CD: 'Jefe de centro de distribución',
  SUPERVISOR_ZONAL: 'Supervisor zonal',
  ENCARGADO_TIENDA: 'Encargado de tienda',
  ALMACENERO: 'Almacenero / despachador',
  AUXILIAR_INVENTARIOS: 'Auxiliar de inventarios',
};

/** Roles que solo consultan (no crean ni aprueban). */
export const ROLES_SOLO_LECTURA: readonly Rol[] = [Rol.COMITE];

/** Secciones del panel y qué roles pueden verlas. La web arma el menú con esto. */
export const SECCIONES = [
  { ruta: '/dashboard', titulo: 'Panel de control', roles: 'TODOS' },
  { ruta: '/solicitudes', titulo: 'Solicitudes', roles: 'TODOS' },
  {
    ruta: '/aprobaciones',
    titulo: 'Aprobaciones',
    roles: [Rol.GERENTE, Rol.JEFE_CATEGORIAS, Rol.JEFE_COMPRAS, Rol.JEFE_CD, Rol.SUPERVISOR_ZONAL],
  },
  { ruta: '/actividades', titulo: 'Actividades', roles: 'TODOS' },
  { ruta: '/procesos', titulo: 'Procesos', roles: 'TODOS' },
  { ruta: '/indicadores', titulo: 'Indicadores', roles: 'TODOS' },
  {
    ruta: '/reportes',
    titulo: 'Reportes',
    roles: [Rol.ADMIN, Rol.GERENTE, Rol.COMITE, Rol.JEFE_CATEGORIAS, Rol.JEFE_COMPRAS, Rol.JEFE_CD, Rol.SUPERVISOR_ZONAL, Rol.AUXILIAR_INVENTARIOS],
  },
  { ruta: '/usuarios', titulo: 'Usuarios', roles: [Rol.ADMIN] },
] as const satisfies readonly { ruta: string; titulo: string; roles: 'TODOS' | readonly Rol[] }[];

export function puedeVerSeccion(rol: Rol, roles: 'TODOS' | readonly Rol[]): boolean {
  return roles === 'TODOS' || roles.includes(rol);
}
