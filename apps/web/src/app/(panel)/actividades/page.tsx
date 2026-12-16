"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Cargando, Encabezado, ErrorCarga, EstadoActividadBadge, Vacio } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatoFechaHora } from "@/lib/formato";
import { useSesion } from "@/lib/sesion";
import type { Actividad } from "@/lib/tipos-api";

export default function ActividadesPage() {
  const { data: usuario } = useSesion();
  const queryClient = useQueryClient();
  const [soloMias, setSoloMias] = useState(true);

  const { data, isLoading, error } = useQuery({
    queryKey: ["actividades", soloMias],
    queryFn: () => api<Actividad[]>(`/actividades?mias=${soloMias}`),
  });

  const cambiar = useMutation({
    mutationFn: ({ id, estado }: { id: number; estado: "EN_CURSO" | "COMPLETADA" }) =>
      api(`/actividades/${id}/estado`, { method: "PATCH", json: { estado } }),
    onSuccess: () => {
      toast.success("Actividad actualizada");
      void queryClient.invalidateQueries({ queryKey: ["actividades"] });
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div>
      <Encabezado titulo="Actividades" descripcion="Tareas con responsable y fecha. Se generan al aprobar una solicitud según la plantilla de su proceso.">
        <Button variant={soloMias ? "default" : "outline"} size="sm" onClick={() => setSoloMias(true)}>
          Mías
        </Button>
        <Button variant={!soloMias ? "default" : "outline"} size="sm" onClick={() => setSoloMias(false)}>
          Todo el equipo
        </Button>
      </Encabezado>

      {isLoading ? (
        <Cargando />
      ) : error ? (
        <ErrorCarga error={error} />
      ) : !data?.length ? (
        <Vacio texto="No hay actividades." />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Actividad</TableHead>
                <TableHead>Solicitud</TableHead>
                <TableHead>Responsable</TableHead>
                <TableHead>Fecha límite</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((a) => {
                const esMia = a.responsable.id === usuario?.id;
                return (
                  <TableRow key={a.id}>
                    <TableCell>
                      {a.titulo}
                      <p className="text-xs text-muted-foreground">{a.proceso?.nombre}</p>
                    </TableCell>
                    <TableCell>
                      {a.solicitud ? (
                        <Link href={`/solicitudes/${a.solicitud.id}`} className="font-mono text-primary hover:underline">
                          {a.solicitud.codigo}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>{a.responsable.nombre}</TableCell>
                    <TableCell className="tabular-nums">{formatoFechaHora(a.fechaFinPlan)}</TableCell>
                    <TableCell>
                      <EstadoActividadBadge estado={a.estado} />
                    </TableCell>
                    <TableCell className="text-right">
                      {esMia && a.estado === "PENDIENTE" && (
                        <Button size="sm" variant="outline" onClick={() => cambiar.mutate({ id: a.id, estado: "EN_CURSO" })}>
                          Iniciar
                        </Button>
                      )}
                      {esMia && (a.estado === "EN_CURSO" || a.estado === "VENCIDA") && (
                        <Button size="sm" onClick={() => cambiar.mutate({ id: a.id, estado: "COMPLETADA" })}>
                          Completar
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
