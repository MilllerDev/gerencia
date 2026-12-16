"use client";

import { useQuery } from "@tanstack/react-query";
import { Cargando, Encabezado, ErrorCarga } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { Proceso } from "@/lib/tipos-api";

const TIPO = { ESTRATEGICO: "Estratégico", OPERATIVO: "Operativo", APOYO: "Soporte" } as const;

export default function ProcesosPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ["procesos"], queryFn: () => api<Proceso[]>("/procesos") });

  return (
    <div>
      <Encabezado
        titulo="Procesos"
        descripcion="Cadena de valor de Plaza Autoservicios (arquitectura de negocio TOGAF), clasificada y documentada."
      />
      {isLoading ? (
        <Cargando />
      ) : error ? (
        <ErrorCarga error={error} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data?.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>{p.nombre}</CardTitle>
                  <Badge variant="outline">{TIPO[p.tipo]}</Badge>
                </div>
                <CardDescription>
                  {p.codigo} · v{p.version} · dueño: {p.dueno?.nombre ?? "sin asignar"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>{p.objetivo}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {p.slaHoras ? `SLA ${p.slaHoras} h · ` : ""}
                  {p._count.plantillas} actividades en plantilla · {p._count.solicitudes} solicitudes
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {/* TODO: detalle del proceso, edición con versionado y adjuntos (diagrama BPMN). */}
    </div>
  );
}
