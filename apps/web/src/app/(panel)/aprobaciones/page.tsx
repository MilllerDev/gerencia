"use client";

import { TIPO_SOLICITUD_ETIQUETA } from "@plaza/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { Cargando, Encabezado, ErrorCarga, PrioridadBadge, Vacio } from "@/components/comunes";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatoFechaHora, formatoSoles } from "@/lib/formato";
import type { SolicitudResumen } from "@/lib/tipos-api";

export default function AprobacionesPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["aprobaciones", "pendientes"],
    queryFn: () => api<SolicitudResumen[]>("/aprobaciones/pendientes"),
  });

  const aprobar = useMutation({
    mutationFn: (id: number) => api(`/aprobaciones/${id}/decision`, { method: "POST", json: { decision: "APROBAR" } }),
    onSuccess: () => {
      toast.success("Solicitud aprobada");
      void queryClient.invalidateQueries();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div>
      <Encabezado
        titulo="Aprobaciones pendientes"
        descripcion="Solicitudes que esperan tu decisión. Para observar o rechazar, abre la solicitud y deja un comentario."
      />
      {isLoading ? (
        <Cargando />
      ) : error ? (
        <ErrorCarga error={error} />
      ) : !data?.length ? (
        <Vacio texto="No tienes aprobaciones pendientes." />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Tienda</TableHead>
                <TableHead>Prioridad</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead>Enviada</TableHead>
                <TableHead>Plazo</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono">{s.codigo}</TableCell>
                  <TableCell>{TIPO_SOLICITUD_ETIQUETA[s.tipo]}</TableCell>
                  <TableCell>{s.tienda?.nombre ?? "CD"}</TableCell>
                  <TableCell>
                    <PrioridadBadge prioridad={s.prioridad} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatoSoles(s.montoEstimado)}</TableCell>
                  <TableCell className="tabular-nums">{formatoFechaHora(s.enviadaAt)}</TableCell>
                  <TableCell className="tabular-nums">{formatoFechaHora(s.fechaLimite)}</TableCell>
                  <TableCell className="flex justify-end gap-2">
                    <Link href={`/solicitudes/${s.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      Revisar
                    </Link>
                    <Button size="sm" disabled={aprobar.isPending} onClick={() => aprobar.mutate(s.id)}>
                      Aprobar
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
