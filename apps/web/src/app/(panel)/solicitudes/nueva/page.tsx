"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  crearSolicitudSchema,
  MotivoMerma,
  ROLES_SOLICITANTES,
  TIPO_SOLICITUD_ETIQUETA,
  TipoSolicitud,
  type CrearSolicitudInput,
} from "@plaza/shared";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Encabezado, Selector } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { formatoSoles } from "@/lib/formato";
import { useSesion } from "@/lib/sesion";
import type { Producto } from "@/lib/tipos-api";

export default function NuevaSolicitudPage() {
  const router = useRouter();
  const { data: usuario } = useSesion();
  const { data: productos = [] } = useQuery({ queryKey: ["productos"], queryFn: () => api<Producto[]>("/catalogo/productos") });
  const { data: proveedores = [] } = useQuery({
    queryKey: ["proveedores"],
    queryFn: () => api<{ id: number; razonSocial: string }[]>("/catalogo/proveedores"),
  });

  const tiposPermitidos = Object.values(TipoSolicitud).filter((t) => usuario && ROLES_SOLICITANTES[t].includes(usuario.rol));

  const form = useForm<CrearSolicitudInput>({
    resolver: zodResolver(crearSolicitudSchema),
    defaultValues: { tipo: tiposPermitidos[0] ?? "REPOSICION", descripcion: "", detalles: [{ productoId: 0, cantidad: 1 }] },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "detalles" });
  const tipo = useWatch({ control: form.control, name: "tipo" });
  const detalles = useWatch({ control: form.control, name: "detalles" });
  const costo = new Map(productos.map((p) => [p.id, p.costo]));
  const monto = detalles.reduce((t, d) => t + (costo.get(Number(d.productoId)) ?? 0) * (Number(d.cantidad) || 0), 0);
  const errores = form.formState.errors;

  const guardar = form.handleSubmit(async (datos) => {
    try {
      const creada = await api<{ id: number; codigo: string }>("/solicitudes", { method: "POST", json: datos });
      toast.success(`Solicitud ${creada.codigo} creada como borrador. Revísala y envíala.`);
      router.push(`/solicitudes/${creada.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  });

  if (usuario && tiposPermitidos.length === 0) {
    return <p className="text-sm text-muted-foreground">Tu rol no registra solicitudes.</p>;
  }

  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Nueva solicitud" descripcion="Se guarda como borrador; luego la envías a aprobación." />
      <Card>
        <CardContent>
          <form onSubmit={guardar} className="space-y-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tipo">Tipo</Label>
                <Selector id="tipo" className="w-full" {...form.register("tipo")}>
                  {tiposPermitidos.map((t) => (
                    <option key={t} value={t}>
                      {TIPO_SOLICITUD_ETIQUETA[t]}
                    </option>
                  ))}
                </Selector>
              </div>
              {tipo === "COMPRA" && (
                <div className="space-y-2">
                  <Label htmlFor="proveedor">Proveedor</Label>
                  <Selector id="proveedor" className="w-full" {...form.register("proveedorId", { setValueAs: (v) => (v ? Number(v) : undefined) })}>
                    <option value="">Sin definir</option>
                    {proveedores.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.razonSocial}
                      </option>
                    ))}
                  </Selector>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="descripcion">Descripción</Label>
              <Textarea id="descripcion" {...form.register("descripcion")} placeholder="Ej.: góndola de aceites vacía desde la mañana" />
              {errores.descripcion && <p className="text-xs text-destructive">{errores.descripcion.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Productos</Label>
              {fields.map((f, i) => (
                <div key={f.id} className="flex flex-wrap items-center gap-2">
                  <Selector className="min-w-0 flex-1" {...form.register(`detalles.${i}.productoId`, { valueAsNumber: true })} aria-label="Producto">
                    <option value={0}>Elige un producto…</option>
                    {productos
                      .filter((p) => tipo !== "MERMA" || p.perecible)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} · {p.categoria.nombre}
                        </option>
                      ))}
                  </Selector>
                  <Input
                    type="number"
                    min={1}
                    className="w-24"
                    aria-label="Cantidad"
                    {...form.register(`detalles.${i}.cantidad`, { valueAsNumber: true })}
                  />
                  {tipo === "MERMA" && (
                    <Selector {...form.register(`detalles.${i}.motivo`)} aria-label="Motivo de la merma">
                      <option value="">Motivo…</option>
                      {Object.values(MotivoMerma).map((m) => (
                        <option key={m} value={m}>
                          {m === "DANIO" ? "daño" : m.toLowerCase()}
                        </option>
                      ))}
                    </Selector>
                  )}
                  <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)} disabled={fields.length === 1} aria-label="Quitar producto">
                    <Trash2 />
                  </Button>
                </div>
              ))}
              {errores.detalles && (
                <p className="text-xs text-destructive">{errores.detalles.message ?? errores.detalles.root?.message ?? "Revisa los productos"}</p>
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => append({ productoId: 0, cantidad: 1 })}>
                <Plus /> Agregar producto
              </Button>
            </div>

            <div className="flex items-center justify-between border-t pt-4">
              <p className="text-sm">
                Monto estimado: <span className="font-medium tabular-nums">{formatoSoles(monto)}</span>
              </p>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                Guardar borrador
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
