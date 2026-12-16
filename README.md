# Plaza Abastece

Sistema de gestión del proceso de **abastecimiento** de Plaza Autoservicios Huacho (C.H. Retail S.A.C.): pedidos de reposición, reportes de quiebre de stock, bajas por merma y requerimientos de compra entre las 33 tiendas, el centro de distribución (CD) y Compras.

Es el piloto de "control de inventarios y abastecimiento con tablero de indicadores" propuesto en el análisis de arquitectura empresarial (TOGAF) del curso de Gerencia de TI (UNJFSC). El panel de control compara cada indicador **antes y después** de implantar el sistema. Así se cumple la condición del trabajo: demostrar cómo mejora el proceso.

> **Datos simulados.** Las tiendas, los usuarios, los productos, los proveedores y las 12 semanas de historia son ficticios. Los genera `apps/api/prisma/seed.ts` con una semilla fija. Cada gráfico y cada tabla de indicadores lo indica.

## Stack

Todo en TypeScript, en un monorepo con **pnpm** y **Turborepo**:

| Parte | Tecnología |
|---|---|
| `apps/web` | Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui, TanStack Query, react-hook-form, Recharts |
| `apps/api` | NestJS 12, Prisma 7, PostgreSQL 18, JWT en cookie httpOnly, Swagger, exceljs |
| `packages/shared` | Roles, máquina de estados de solicitudes, definición de KPIs y esquemas zod. La API y la web usan los mismos. |

## Requisitos

- Node.js 24 o superior
- pnpm 12 (`corepack enable`)
- Docker Desktop, para PostgreSQL

## Puesta en marcha

```powershell
pnpm install
```

```powershell
Copy-Item apps/api/.env.example apps/api/.env; Copy-Item apps/web/.env.example apps/web/.env.local
```

```powershell
pnpm db:up
```

```powershell
pnpm db:generate
```

```powershell
pnpm db:migrate
```

```powershell
pnpm db:seed
```

```powershell
pnpm dev
```

| Qué | Dónde |
|---|---|
| Web | http://localhost:3000 |
| API | http://localhost:4000/api (la web la usa por el mismo origen: `localhost:3000/api/*`) |
| Documentación de la API (Swagger) | http://localhost:4000/api/docs |
| Explorar la base de datos | `pnpm db:studio` |

`pnpm db:reset` borra la base, vuelve a migrar y la siembra de nuevo. Úsalo antes de cada exposición para empezar con los datos limpios.

## Cuentas de prueba

Todas usan la contraseña `Plaza2026!`. La pantalla de ingreso las muestra y se pueden elegir con un clic.

| Rol | Correo | Qué hace |
|---|---|---|
| Administrador | `admin@plaza.test` | Usuarios y configuración |
| Gerente general | `gerente@plaza.test` | Ve todo; aprueba compras de más de S/ 5,000 |
| Comité de TI | `comite@plaza.test` | Solo lectura: indicadores y reportes |
| Jefe del CD | `cd@plaza.test` | Aprueba quiebres; dueño de distribución |
| Jefe de compras | `compras@plaza.test` | Aprueba requerimientos de compra |
| Jefe de categorías | `categorias@plaza.test` | Aprueba mermas de más de S/ 500 |
| Supervisor zonal | `supervisor1@plaza.test` … `supervisor5@plaza.test` | Aprueba reposiciones y mermas de su zona |
| Encargado de tienda | `tienda01@plaza.test` … `tienda33@plaza.test` | Crea solicitudes de su tienda |
| Almacenero | `almacen1@plaza.test` … `almacen4@plaza.test` | Atiende pedidos y ejecuta actividades |
| Auxiliar de inventarios | `inventarios@plaza.test` | Sigue quiebres y mermas, actualiza el kardex y descarga reportes |

## Módulos

| # | Módulo del curso | En el sistema |
|---|---|---|
| 1 | Usuarios | El administrador registra usuarios, cambia su rol, tienda o zona, los desactiva y restablece contraseñas. Ingreso con JWT en cookie, 10 roles y menú filtrado por rol (`/usuarios`). |
| 2 | Procesos | Mapa de procesos TOGAF: los 14 procesos del informe con dueño, tipo, SLA y plantilla de actividades (`/procesos`) |
| 3 | Actividades | Tareas generadas al aprobar una solicitud, asignadas a quien tiene menos carga. Se marcan vencidas cada hora (`/actividades`). |
| 4 | Solicitudes | Reposición, quiebre, merma y compra, con detalle de productos (`/solicitudes`) |
| 5 | Aprobaciones | Aprobación por niveles según tipo y monto; observar o rechazar exige un comentario (`/aprobaciones`) |
| 6 | Indicadores | 9 KPIs con fórmula, meta y comparación antes y después. Se guarda una medición semanal (`/indicadores`). |
| 7 | Reportes | Excel de indicadores y de solicitudes (`/reportes`) |
| 8 | Panel de control | Estado actual, KPIs con su mejora y tendencia semanal con la fecha de implantación marcada (`/dashboard`) |

### Flujo de una solicitud

```
BORRADOR → ENVIADA → (OBSERVADA ↺) → APROBADA → EN_ATENCION → ATENDIDA → CERRADA
                    ↘ RECHAZADA                                        ANULADA (desde borrador u observada)
```

La máquina de estados está en `packages/shared/src/flujo-solicitud.ts`. La API la usa para validar cada acción y la web para mostrar solo los botones permitidos. Todo cambio queda en el historial de la solicitud (trazabilidad).

### Indicadores

| Código | Indicador | Problema que ataca |
|---|---|---|
| TCR | Tiempo de ciclo de reposición | Retrasos en el abastecimiento |
| TAP | Tiempo promedio de aprobación | Retrasos en el abastecimiento |
| SLA | Cumplimiento de plazo | Retrasos en el abastecimiento |
| TRQ | Tiempo de resolución de quiebres | Faltante de mercadería |
| QPS | Quiebres por tienda y semana | Faltante de mercadería |
| FR | Nivel de servicio del CD (fill rate) | Faltante de mercadería |
| MER | Valor de mermas por semana | Exceso de mercadería |
| RET | Tasa de retrabajo | Calidad del proceso |
| ACT | Actividades a tiempo | Productividad |

Las fórmulas y metas están en `packages/shared/src/kpis.ts`. La API las calcula con SQL sobre las fechas de cada solicitud (`apps/api/src/modules/indicators/indicators.service.ts`). La línea base son las 8 semanas anteriores a `fecha_implantacion` (tabla `configuracion`).

## Guion sugerido para la demostración

1. Ingresa como **gerente** y muestra el panel: los KPIs antes y después, y la línea de implantación en los gráficos.
2. Ingresa como **tienda01** y crea un *reporte de quiebre de stock*. Ya hay un borrador listo. Envíalo.
3. Ingresa como **cd** (Jefe del CD), abre *Aprobaciones* y aprueba. Se generan las actividades.
4. Ingresa como **almacenero** (`almacen1` a `almacen4`; cada actividad muestra a quién se asignó). En *Actividades*, inicia y completa las tareas. En la solicitud, usa *Iniciar atención* y luego *Marcar como atendida*.
5. Vuelve como **tienda01** y confirma la recepción. La solicitud queda **cerrada**, con todo su historial.
6. Descarga los reportes en Excel desde *Reportes*.

## Estructura

```
apps/
  api/            NestJS: src/modules/<módulo>, prisma/schema.prisma, prisma/seed.ts
  web/            Next.js: src/app/(panel)/<módulo>/page.tsx
packages/
  shared/         Lógica y tipos compartidos (roles, flujo, KPIs, esquemas)
docker-compose.yml   PostgreSQL 18
turbo.json           Tareas del monorepo
```

## Comandos útiles

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Levanta el paquete compartido, la API y la web en modo desarrollo |
| `pnpm build` | Compila todo |
| `pnpm typecheck` | Revisa los tipos en todo el monorepo |
| `pnpm lint` | Revisa el estilo del código |
| `pnpm test` | Pruebas unitarias (flujo de solicitudes; enums de Prisma sincronizados con los compartidos) |
| `pnpm --filter api test:e2e` | Pruebas de punta a punta de la API (requiere la base levantada y sembrada) |

## Supuestos y pendientes

**Supuestos del caso:** las 33 tiendas salen de los 36 establecimientos del informe, descontando el CD, el centro de acopio y las oficinas (se asume que están en Huacho); la agrupación en 5 zonas es ficticia; los roles de Jefe del CD y Comité de TI no figuran en el informe. También son supuestos los umbrales de aprobación (S/ 5,000 para compras; S/ 500 para mermas), los SLA por tipo de solicitud y las metas de los KPIs. Están en `packages/shared` y se pueden ajustar.

**Pendiente:**

- Al desactivar a un usuario, su sesión abierta sigue válida hasta que vence (8 h). Para cortarla al instante, el guard debería consultar la base en cada petición.
- Edición de procesos y carga de documentos.
- Reportes en PDF.
- Notificaciones. La tabla existe, pero falta la bandeja y el envío.
