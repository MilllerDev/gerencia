"use client";

import { ROL_ETIQUETA, TIPO_SOLICITUD_ETIQUETA, TRANSICIONES, type AccionSolicitud } from "@plaza/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Cargando, Encabezado, ErrorCarga, EstadoActividadBadge, EstadoSolicitudBadge, PrioridadBadge } from "@/components/comunes";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { formatoFechaHora, formatoSoles } from "@/lib/formato";
import type { SolicitudDetalle } from "@/lib/tipos-api";

const VARIANTE: Partial<Record<AccionSolicitud, "default" | "outline" | "destructive">> = {
  OBSERVAR: "outline",
  RECHAZAR: "destructive",
  ANULAR: "destructive",
};

export default function SolicitudDetallePage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [comentario, setComentario] = useState("");

  const { data: s, isLoading, error } = useQuery({
    queryKey: ["solicitud", id],
    queryFn: () => api<SolicitudDetalle>(`/solicitudes/${id}`),
  });

  const accion = useMutation({
    mutationFn: (a: AccionSolicitud) =>
      api(`/solicitudes/${id}/acciones`, { method: "POST", json: { accion: a, comentario: comentario || undefined } }),
    onSuccess: (_, a) => {
      toast.success(`Listo: ${TRANSICIONES[a].etiqueta.toLowerCase()}`);
      setComentario("");
      void queryClient.invalidateQueries();
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <Cargando />;
  if (error || !s) return <ErrorCarga error={error} />;

  return (
    <div className="space-y-6">
      <Link href="/solicitudes" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        <ArrowLeft /> Volver
      </Link>
      <Encabezado titulo={`${s.codigo} · ${TIPO_SOLICITUD_ETIQUETA[s.tipo]}`} descripcion={s.descripcion}>
        <PrioridadBadge prioridad={s.prioridad} />
        <EstadoSolicitudBadge estado={s.estado} />
      </Encabezado>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Productos</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead className="text-right">Solicitado</TableHead>
                  <TableHead className="text-right">Atendido</TableHead>
                  <TableHead className="text-right">Costo unit.</TableHead>
                  {s.tipo === "MERMA" && <TableHead>Motivo</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.detalles.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      {d.producto.nombre} <span className="text-xs text-muted-foreground">{d.producto.sku}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{d.cantidadSolicitada}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.cantidadAtendida}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatoSoles(d.costoUnitario)}</TableCell>
                    {s.tipo === "MERMA" && <TableCell>{d.motivo?.toLowerCase()}</TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="mt-3 text-right text-sm">
              Monto estimado: <span className="font-medium tabular-nums">{formatoSoles(s.montoEstimado)}</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Datos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <Dato etiqueta="Tienda" valor={s.tienda ? `${s.tienda.nombre} (${s.tienda.zona.nombre})` : "Centro de distribución"} />
            {s.proveedor && <Dato etiqueta="Proveedor" valor={s.proveedor.razonSocial} />}
            <Dato etiqueta="Proceso" valor={`${s.proceso.codigo} · ${s.proceso.nombre}`} />
            <Dato etiqueta="Solicitante" valor={s.solicitante.nombre} />
            <Dato etiqueta="Enviada" valor={formatoFechaHora(s.enviadaAt)} />
            <Dato etiqueta="Plazo (SLA)" valor={formatoFechaHora(s.fechaLimite)} />
            <Dato etiqueta="Decidida" valor={formatoFechaHora(s.decididaAt)} />
            <Dato etiqueta="Cerrada" valor={formatoFechaHora(s.cerradaAt)} />
            <Dato etiqueta="Veces observada" valor={String(s.vecesObservada)} />
          </CardContent>
        </Card>
      </div>

      {s.acciones.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Acciones disponibles para ti</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              placeholder="Comentario (obligatorio para observar, rechazar o anular)"
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              {s.acciones.map((a) => (
                <Button key={a} variant={VARIANTE[a] ?? "default"} disabled={accion.isPending} onClick={() => accion.mutate(a)}>
                  {TRANSICIONES[a].etiqueta}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Aprobaciones</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {s.aprobaciones.length === 0 && <p className="text-muted-foreground">Aún no se envía a aprobación.</p>}
            {s.aprobaciones.map((a) => (
              <div key={a.id} className="flex justify-between gap-2 border-b pb-2 last:border-0">
                <div>
                  <p>
                    Nivel {a.nivel}: {ROL_ETIQUETA[a.rolRequerido]}
                  </p>
                  {a.comentario && <p className="text-muted-foreground">“{a.comentario}”</p>}
                </div>
                <div className="text-right">
                  <p className="font-medium">{a.decision?.toLowerCase() ?? "pendiente"}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.aprobador?.nombre} {formatoFechaHora(a.decididaAt)}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Actividades generadas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {s.actividades.length === 0 && <p className="text-muted-foreground">Se generan al aprobar la solicitud.</p>}
            {s.actividades.map((a) => (
              <div key={a.id} className="flex justify-between gap-2 border-b pb-2 last:border-0">
                <div>
                  <p>{a.titulo}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.responsable.nombre} · hasta {formatoFechaHora(a.fechaFinPlan)}
                  </p>
                </div>
                <EstadoActividadBadge estado={a.estado} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial (trazabilidad)</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2 border-l pl-4 text-sm">
            {s.historial.map((h) => (
              <li key={h.id}>
                <span className="font-medium">{h.accion.replaceAll("_", " ").toLowerCase()}</span>
                {h.estadoNuevo && <span className="text-muted-foreground"> → {h.estadoNuevo.toLowerCase()}</span>}
                <span className="text-muted-foreground">
                  {" "}
                  · {h.usuario?.nombre ?? "sistema"} · {formatoFechaHora(h.createdAt)}
                </span>
                {h.comentario && <p className="text-muted-foreground">“{h.comentario}”</p>}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <p className="flex justify-between gap-4">
      <span className="text-muted-foreground">{etiqueta}</span>
      <span className="text-right">{valor}</span>
    </p>
  );
}
