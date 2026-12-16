"use client";

import { ESTADO_SOLICITUD_ETIQUETA, formatearKpi, type DashboardResumen, type EstadoSolicitud, type KpiComparativo } from "@plaza/shared";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { Cargando, Encabezado, ErrorCarga } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { api } from "@/lib/api";
import { formatoFecha } from "@/lib/formato";

/** Un solo tono por gráfico (una serie cada uno). Paleta de referencia de la skill dataviz, slot 1. */
const SERIE = "[--serie:#257de0] dark:[--serie:#338ced]";
const MS_SEMANA = 7 * 24 * 3_600_000;

const configCiclo = { cicloHoras: { label: "Tiempo de ciclo (h)", color: "var(--serie)" } } satisfies ChartConfig;
const configQuiebres = { quiebres: { label: "Quiebres reportados", color: "var(--serie)" } } satisfies ChartConfig;

function TarjetaKpi({ k }: { k: KpiComparativo }) {
  const mejora = k.mejoraPct;
  const Icono = mejora === null || Math.abs(mejora) < 1 ? Minus : (mejora > 0) === (k.sentido === "MAYOR_MEJOR") ? ArrowUpRight : ArrowDownRight;
  const cumpleMeta =
    k.meta !== null && k.despues !== null && (k.sentido === "MENOR_MEJOR" ? k.despues <= k.meta : k.despues >= k.meta);
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription className="truncate" title={k.nombre}>
          {k.nombre}
        </CardDescription>
        <CardTitle className="text-2xl tabular-nums">{formatearKpi(k.despues, k.unidad)}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-xs text-muted-foreground">
        <p className="tabular-nums">
          Antes: <span className="text-foreground">{formatearKpi(k.antes, k.unidad)}</span>
          {k.meta !== null && (
            <>
              {" · "}Meta: <span className="text-foreground">{formatearKpi(k.meta, k.unidad)}</span>
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {mejora !== null && (
            <Badge variant={mejora >= 0 ? "secondary" : "destructive"} className="tabular-nums">
              <Icono /> {mejora >= 0 ? "Mejora" : "Empeora"} {Math.abs(mejora).toFixed(0)} %
            </Badge>
          )}
          {k.meta !== null && k.despues !== null && <Badge variant="outline">{cumpleMeta ? "✓ cumple meta" : "✗ bajo la meta"}</Badge>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const d = await api<DashboardResumen>("/dashboard");
      // Solo semanas completas: la semana en curso daría conteos engañosamente bajos.
      const ahora = Date.now();
      return { ...d, tendenciaSemanal: d.tendenciaSemanal.filter((s) => new Date(s.semana).getTime() + MS_SEMANA <= ahora) };
    },
    refetchInterval: 60_000, // métricas "en tiempo real" para el comité
  });

  if (isLoading) return <Cargando filas={8} />;
  if (error || !data) return <ErrorCarga error={error} />;

  const implantacion = new Date(data.fechaImplantacion);
  const semanas = data.tendenciaSemanal;
  const semanaImplantacion = semanas.find((s) => {
    const inicio = new Date(s.semana).getTime();
    return inicio <= implantacion.getTime() && implantacion.getTime() < inicio + MS_SEMANA;
  })?.semana;
  // Las semanas llegan como fecha UTC (lunes); se formatean en UTC para no correrse un día.
  const etiquetaSemana = (v: string) => new Date(v).toLocaleDateString("es-PE", { day: "2-digit", month: "short", timeZone: "UTC" });

  return (
    <div className="space-y-6">
      <Encabezado
        titulo="Panel de control"
        descripcion={`Indicadores antes y después de la implantación del sistema (${formatoFecha(implantacion)}). Se actualiza cada minuto.`}
      >
        <Badge variant="outline">Datos simulados</Badge>
      </Encabezado>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardDescription>Quiebres de stock abiertos</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{data.quiebresAbiertos}</CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Solicitudes fuera de plazo (SLA vencido)</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{data.solicitudesVencidas}</CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Solicitudes en curso</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {data.solicitudesPorEstado
                .filter((e) => ["ENVIADA", "OBSERVADA", "APROBADA", "EN_ATENCION", "ATENDIDA"].includes(e.estado))
                .reduce((t, e) => t + e.total, 0)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">Indicadores: valor actual frente a la línea base</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.kpis.map((k) => (
            <TarjetaKpi key={k.codigo} k={k} />
          ))}
        </div>
      </section>

      <div className={`grid gap-4 lg:grid-cols-2 ${SERIE}`}>
        <Card>
          <CardHeader>
            <CardTitle>Tiempo de ciclo de reposición por semana</CardTitle>
            <CardDescription>Horas promedio desde el envío hasta la recepción en tienda · datos simulados</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={configCiclo} className="h-64 w-full">
              <LineChart data={semanas} margin={{ top: 16, right: 12, left: 0 }}>
                <CartesianGrid vertical={false} strokeOpacity={0.4} />
                <XAxis dataKey="semana" tickFormatter={etiquetaSemana} tickLine={false} axisLine={false} />
                <YAxis width={40} tickLine={false} axisLine={false} unit=" h" />
                {semanaImplantacion && (
                  <ReferenceLine x={semanaImplantacion} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "Implantación", position: "top", fontSize: 11, fill: "var(--muted-foreground)" }} />
                )}
                <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => `Semana del ${etiquetaSemana(String(v))}`} />} />
                <Line dataKey="cicloHoras" type="monotone" stroke="var(--color-cicloHoras)" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quiebres de stock reportados por semana</CardTitle>
            <CardDescription>Todas las tiendas · datos simulados</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={configQuiebres} className="h-64 w-full">
              <BarChart data={semanas} margin={{ top: 16, right: 12, left: 0 }}>
                <CartesianGrid vertical={false} strokeOpacity={0.4} />
                <XAxis dataKey="semana" tickFormatter={etiquetaSemana} tickLine={false} axisLine={false} />
                <YAxis width={40} tickLine={false} axisLine={false} allowDecimals={false} />
                {semanaImplantacion && (
                  <ReferenceLine x={semanaImplantacion} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "Implantación", position: "top", fontSize: 11, fill: "var(--muted-foreground)" }} />
                )}
                <ChartTooltip cursor={{ fillOpacity: 0.3 }} content={<ChartTooltipContent labelFormatter={(v) => `Semana del ${etiquetaSemana(String(v))}`} />} />
                <Bar dataKey="quiebres" fill="var(--color-quiebres)" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <details className="rounded-lg border p-4 text-sm">
        <summary className="cursor-pointer font-medium">Ver datos en tabla</summary>
        <table className="mt-3 w-full text-left tabular-nums">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 font-normal">Semana</th>
              <th className="py-1 font-normal">Tiempo de ciclo (h)</th>
              <th className="py-1 font-normal">Quiebres</th>
            </tr>
          </thead>
          <tbody>
            {semanas.map((s) => (
              <tr key={s.semana} className="border-t">
                <td className="py-1">{new Date(s.semana).toLocaleDateString("es-PE", { dateStyle: "medium", timeZone: "UTC" })}</td>
                <td className="py-1">{s.cicloHoras?.toFixed(1) ?? "—"}</td>
                <td className="py-1">{s.quiebres}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-muted-foreground">
          Solicitudes por estado:{" "}
          {data.solicitudesPorEstado.map((e) => `${ESTADO_SOLICITUD_ETIQUETA[e.estado as EstadoSolicitud]}: ${e.total}`).join(" · ")}
        </p>
      </details>
    </div>
  );
}
