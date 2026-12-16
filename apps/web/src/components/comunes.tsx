"use client";

import {
  ESTADO_SOLICITUD_ETIQUETA,
  TIPO_SOLICITUD_ETIQUETA,
  type EstadoActividad,
  type EstadoSolicitud,
  type Prioridad,
  type TipoSolicitud,
} from "@plaza/shared";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export function Encabezado({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-muted-foreground">{descripcion}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}

const COLOR_ESTADO: Record<EstadoSolicitud, string> = {
  BORRADOR: "bg-muted text-muted-foreground",
  ENVIADA: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  OBSERVADA: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200",
  APROBADA: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  EN_ATENCION: "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200",
  ATENDIDA: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
  CERRADA: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  RECHAZADA: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  ANULADA: "bg-muted text-muted-foreground line-through",
};

export function EstadoSolicitudBadge({ estado }: { estado: EstadoSolicitud }) {
  return <Badge className={COLOR_ESTADO[estado]}>{ESTADO_SOLICITUD_ETIQUETA[estado]}</Badge>;
}

export function TipoSolicitudTexto({ tipo }: { tipo: TipoSolicitud }) {
  return <span>{TIPO_SOLICITUD_ETIQUETA[tipo]}</span>;
}

export function PrioridadBadge({ prioridad }: { prioridad: Prioridad }) {
  const urgente = prioridad === "URGENTE" || prioridad === "ALTA";
  return <Badge variant={urgente ? "destructive" : "outline"}>{prioridad.toLowerCase()}</Badge>;
}

const ETIQUETA_ACTIVIDAD: Record<EstadoActividad, string> = {
  PENDIENTE: "Pendiente",
  EN_CURSO: "En curso",
  COMPLETADA: "Completada",
  VENCIDA: "Vencida",
};

export function EstadoActividadBadge({ estado }: { estado: EstadoActividad }) {
  const variante = estado === "VENCIDA" ? "destructive" : estado === "COMPLETADA" ? "secondary" : "outline";
  return <Badge variant={variante}>{ETIQUETA_ACTIVIDAD[estado]}</Badge>;
}

export function Cargando({ filas = 5 }: { filas?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: filas }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function ErrorCarga({ error }: { error: Error | null }) {
  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
      No se pudo cargar la información: {error?.message ?? "error desconocido"}
    </div>
  );
}

export function Vacio({ texto }: { texto: string }) {
  return <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{texto}</div>;
}

/** Select nativo con el estilo de los inputs de shadcn. */
export function Selector(props: React.ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={`h-9 rounded-lg border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 ${props.className ?? ""}`}
    />
  );
}
