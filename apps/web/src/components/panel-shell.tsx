"use client";

import { puedeVerSeccion, ROL_ETIQUETA, SECCIONES } from "@plaza/shared";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  CheckSquare,
  ClipboardList,
  FileSpreadsheet,
  Gauge,
  ListChecks,
  LogOut,
  Network,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Cargando } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useSesion } from "@/lib/sesion";

const ICONOS: Record<string, LucideIcon> = {
  "/dashboard": Gauge,
  "/solicitudes": ClipboardList,
  "/aprobaciones": CheckSquare,
  "/actividades": ListChecks,
  "/procesos": Network,
  "/indicadores": BarChart3,
  "/reportes": FileSpreadsheet,
  "/usuarios": Users,
};

const suscribirNada = () => () => {};
/** true solo en el navegador: el panel depende de la sesión, así que no se prerenderiza en el servidor. */
function useEnCliente() {
  return useSyncExternalStore(suscribirNada, () => true, () => false);
}

export function PanelShell({ children }: { children: React.ReactNode }) {
  const enCliente = useEnCliente();
  const { data: usuario, isLoading } = useSesion();
  const ruta = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const salir = async () => {
    await api("/auth/logout", { method: "POST" });
    queryClient.clear();
    router.replace("/login");
  };

  // Servidor y primer render del cliente coinciden (esqueleto): sin errores de hidratación.
  if (!enCliente) {
    return (
      <div className="p-8">
        <Cargando filas={6} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-sidebar p-3 md:flex">
        <div className="px-2 py-3">
          <p className="text-sm font-semibold">Plaza Abastece</p>
          <p className="text-xs text-muted-foreground">Plaza Autoservicios</p>
        </div>
        <nav className="mt-2 flex flex-1 flex-col gap-0.5">
          {usuario &&
            SECCIONES.filter((s) => puedeVerSeccion(usuario.rol, s.roles)).map((s) => {
              const Icono = ICONOS[s.ruta] ?? Gauge;
              const activa = ruta.startsWith(s.ruta);
              return (
                <Link
                  key={s.ruta}
                  href={s.ruta}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${
                    activa ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
                  }`}
                >
                  <Icono className="size-4" />
                  {s.titulo}
                </Link>
              );
            })}
        </nav>
        <div className="border-t pt-3">
          {isLoading || !usuario ? (
            <Skeleton className="h-10" />
          ) : (
            <div className="space-y-2 px-2">
              <div>
                <p className="truncate text-sm font-medium">{usuario.nombre}</p>
                <p className="truncate text-xs text-muted-foreground">{ROL_ETIQUETA[usuario.rol]}</p>
              </div>
              <Button variant="outline" size="sm" className="w-full" onClick={salir}>
                <LogOut /> Cerrar sesión
              </Button>
            </div>
          )}
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        {/* Menú para celular: el encargado de tienda usa el sistema desde el teléfono. */}
        <nav className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b bg-background/95 p-2 backdrop-blur md:hidden">
          {usuario &&
            SECCIONES.filter((s) => puedeVerSeccion(usuario.rol, s.roles)).map((s) => (
              <Link
                key={s.ruta}
                href={s.ruta}
                className={`shrink-0 rounded-md px-2.5 py-1 text-sm ${ruta.startsWith(s.ruta) ? "bg-muted font-medium" : "text-muted-foreground"}`}
              >
                {s.titulo}
              </Link>
            ))}
          <button type="button" onClick={salir} className="shrink-0 rounded-md px-2.5 py-1 text-sm text-muted-foreground">
            Salir
          </button>
        </nav>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
