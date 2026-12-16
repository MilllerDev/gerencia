"use client";

import {
  ESTADO_SOLICITUD_ETIQUETA,
  EstadoSolicitud,
  ROLES_SOLICITANTES,
  TIPO_SOLICITUD_ETIQUETA,
  TipoSolicitud,
} from "@plaza/shared";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Cargando, Encabezado, ErrorCarga, EstadoSolicitudBadge, PrioridadBadge, Selector, Vacio } from "@/components/comunes";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatoFechaHora, formatoSoles } from "@/lib/formato";
import { useSesion } from "@/lib/sesion";
import type { SolicitudResumen } from "@/lib/tipos-api";

export default function SolicitudesPage() {
  const { data: usuario } = useSesion();
  const [estado, setEstado] = useState("");
  const [tipo, setTipo] = useState("");

  const params = new URLSearchParams();
  if (estado) params.set("estado", estado);
  if (tipo) params.set("tipo", tipo);
  const { data, isLoading, error } = useQuery({
    queryKey: ["solicitudes", estado, tipo],
    queryFn: () => api<SolicitudResumen[]>(`/solicitudes?${params}`),
  });

  const puedeCrear = usuario && Object.values(ROLES_SOLICITANTES).some((roles) => roles.includes(usuario.rol));

  return (
    <div>
      <Encabezado titulo="Solicitudes" descripcion="Pedidos de reposición, quiebres de stock, compras y bajas por merma.">
        {puedeCrear && (
          <Link href="/solicitudes/nueva" className={buttonVariants()}>
            <Plus /> Nueva solicitud
          </Link>
        )}
      </Encabezado>

      <div className="mb-4 flex flex-wrap gap-2">
        <Selector value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          {Object.values(EstadoSolicitud).map((e) => (
            <option key={e} value={e}>
              {ESTADO_SOLICITUD_ETIQUETA[e]}
            </option>
          ))}
        </Selector>
        <Selector value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Filtrar por tipo">
          <option value="">Todos los tipos</option>
          {Object.values(TipoSolicitud).map((t) => (
            <option key={t} value={t}>
              {TIPO_SOLICITUD_ETIQUETA[t]}
            </option>
          ))}
        </Selector>
      </div>

      {isLoading ? (
        <Cargando />
      ) : error ? (
        <ErrorCarga error={error} />
      ) : !data?.length ? (
        <Vacio texto="No hay solicitudes con esos filtros." />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Tienda</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Prioridad</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead>Enviada</TableHead>
                <TableHead>Plazo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((s) => {
                const vencida = s.fechaLimite && new Date(s.fechaLimite) < new Date() && !["CERRADA", "RECHAZADA", "ANULADA"].includes(s.estado);
                return (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Link href={`/solicitudes/${s.id}`} className="font-mono text-primary underline-offset-4 hover:underline">
                        {s.codigo}
                      </Link>
                    </TableCell>
                    <TableCell>{TIPO_SOLICITUD_ETIQUETA[s.tipo]}</TableCell>
                    <TableCell>{s.tienda?.nombre ?? "Centro de distribución"}</TableCell>
                    <TableCell>
                      <EstadoSolicitudBadge estado={s.estado} />
                    </TableCell>
                    <TableCell>
                      <PrioridadBadge prioridad={s.prioridad} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatoSoles(s.montoEstimado)}</TableCell>
                    <TableCell className="tabular-nums">{formatoFechaHora(s.enviadaAt)}</TableCell>
                    <TableCell className={`tabular-nums ${vencida ? "font-medium text-destructive" : ""}`}>
                      {formatoFechaHora(s.fechaLimite)}
                      {vencida && " · vencida"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Se muestran las 200 más recientes que puedes ver según tu rol.</p>
    </div>
  );
}
