"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { Encabezado } from "@/components/comunes";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ReportesPage() {
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const rango = new URLSearchParams();
  if (desde) rango.set("desde", desde);
  if (hasta) rango.set("hasta", hasta);

  return (
    <div className="max-w-4xl">
      <Encabezado titulo="Reportes" descripcion="Reportes de desempeño en Excel para la gerencia y el comité." />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Indicadores antes vs. después</CardTitle>
            <CardDescription>Evidencia de la mejora del proceso: los 9 KPIs con línea base, valor actual, meta y % de mejora.</CardDescription>
          </CardHeader>
          <CardContent>
            <a href="/api/reportes/kpis.xlsx" className={buttonVariants()}>
              <Download /> Descargar Excel
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Detalle de solicitudes</CardTitle>
            <CardDescription>Cada solicitud con tienda, zona, tiempos, cumplimiento de SLA y origen del dato.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="desde">Desde</Label>
                <Input id="desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hasta">Hasta</Label>
                <Input id="hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
              </div>
            </div>
            <a href={`/api/reportes/solicitudes.xlsx?${rango}`} className={buttonVariants()}>
              <Download /> Descargar Excel
            </a>
          </CardContent>
        </Card>
      </div>
      {/* TODO: versión PDF y reporte por tienda/zona. */}
    </div>
  );
}
