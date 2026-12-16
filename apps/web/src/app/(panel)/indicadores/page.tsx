"use client";

import { formatearKpi, KPIS, type KpiComparativo } from "@plaza/shared";
import { useQuery } from "@tanstack/react-query";
import { Cargando, Encabezado, ErrorCarga } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatoFecha } from "@/lib/formato";

export default function IndicadoresPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["indicadores", "comparativo"],
    queryFn: () => api<{ fechaImplantacion: string; kpis: KpiComparativo[] }>("/indicadores/comparativo"),
  });

  return (
    <div>
      <Encabezado
        titulo="Indicadores"
        descripcion="Qué mide cada indicador, cómo se calcula y cuánto cambió desde la implantación del sistema."
      >
        <Badge variant="outline">Datos simulados</Badge>
      </Encabezado>
      {isLoading ? (
        <Cargando />
      ) : error || !data ? (
        <ErrorCarga error={error} />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            Línea base: antes del {formatoFecha(data.fechaImplantacion)} · Con sistema: desde esa fecha hasta hoy.
          </p>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Indicador</TableHead>
                  <TableHead>Problema que mide</TableHead>
                  <TableHead>Fórmula</TableHead>
                  <TableHead className="text-right">Antes</TableHead>
                  <TableHead className="text-right">Después</TableHead>
                  <TableHead className="text-right">Meta</TableHead>
                  <TableHead className="text-right">Mejora</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {KPIS.map((def) => {
                  const k = data.kpis.find((x) => x.codigo === def.codigo);
                  return (
                    <TableRow key={def.codigo}>
                      <TableCell className="font-medium">
                        {def.nombre} <span className="font-mono text-xs text-muted-foreground">{def.codigo}</span>
                      </TableCell>
                      <TableCell>{def.problema}</TableCell>
                      <TableCell className="max-w-xs whitespace-normal text-xs text-muted-foreground">{def.formula}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatearKpi(k?.antes ?? null, def.unidad)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatearKpi(k?.despues ?? null, def.unidad)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatearKpi(def.meta, def.unidad)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {k?.mejoraPct === null || k?.mejoraPct === undefined ? "—" : `${k.mejoraPct >= 0 ? "▲" : "▼"} ${Math.abs(k.mejoraPct).toFixed(0)} %`}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
