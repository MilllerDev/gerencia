"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  actualizarUsuarioSchema,
  crearUsuarioSchema,
  Rol,
  ROL_ETIQUETA,
  usuarioTieneUbicacion,
} from "@plaza/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { Cargando, Encabezado, ErrorCarga, Selector } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatoFechaHora } from "@/lib/formato";
import { useSesion } from "@/lib/sesion";
import type { UsuarioListado } from "@/lib/tipos-api";

type Lugar = { id: number; nombre: string };

/** En edición la contraseña es opcional (solo para restablecerla). */
const editarUsuarioSchema = actualizarUsuarioSchema.refine(usuarioTieneUbicacion, {
  message: "El encargado de tienda necesita una tienda y el supervisor zonal una zona",
  path: ["rol"],
});

interface ValoresFormulario {
  nombre: string;
  email: string;
  password?: string;
  rol: Rol;
  tiendaId: number | null;
  zonaId: number | null;
}

const aNumero = (v: string) => (v ? Number(v) : null);
const vacioAIndefinido = (v: string) => (v === "" ? undefined : v);

export default function UsuariosPage() {
  const { data: sesion } = useSesion();
  const qc = useQueryClient();
  // null: formulario cerrado · "nuevo": alta · un usuario: edición
  const [editando, setEditando] = useState<UsuarioListado | "nuevo" | null>(null);
  const { data, isLoading, error } = useQuery({ queryKey: ["usuarios"], queryFn: () => api<UsuarioListado[]>("/usuarios") });

  const cambiarEstado = useMutation({
    mutationFn: (u: UsuarioListado) => api(`/usuarios/${u.id}`, { method: "PATCH", json: { activo: !u.activo } }),
    onSuccess: (_, u) => {
      toast.success(u.activo ? `${u.nombre} ya no puede ingresar` : `${u.nombre} puede ingresar de nuevo`);
      void qc.invalidateQueries({ queryKey: ["usuarios"] });
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div>
      <Encabezado titulo="Usuarios" descripcion="Personas con acceso al sistema, su rol y su tienda o zona.">
        {editando === null && (
          <Button onClick={() => setEditando("nuevo")}>
            <UserPlus />
            Registrar usuario
          </Button>
        )}
      </Encabezado>

      {editando !== null && (
        <FormularioUsuario
          key={editando === "nuevo" ? "nuevo" : editando.id}
          usuario={editando === "nuevo" ? undefined : editando}
          onCerrar={() => setEditando(null)}
        />
      )}

      {isLoading ? (
        <Cargando />
      ) : error ? (
        <ErrorCarga error={error} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Correo</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Tienda / zona</TableHead>
                <TableHead>Último acceso</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>{u.nombre}</TableCell>
                  <TableCell className="font-mono text-xs">{u.email}</TableCell>
                  <TableCell>{ROL_ETIQUETA[u.rol]}</TableCell>
                  <TableCell>{u.tienda?.nombre ?? u.zona?.nombre ?? "—"}</TableCell>
                  <TableCell className="tabular-nums">{formatoFechaHora(u.ultimoAcceso)}</TableCell>
                  <TableCell>
                    <Badge variant={u.activo ? "secondary" : "outline"}>{u.activo ? "Activo" : "Inactivo"}</Badge>
                  </TableCell>
                  <TableCell className="space-x-1 text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => setEditando(u)}>
                      Editar
                    </Button>
                    {u.id !== sesion?.id && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={cambiarEstado.isPending}
                        onClick={() => cambiarEstado.mutate(u)}
                      >
                        {u.activo ? "Desactivar" : "Activar"}
                      </Button>
                    )}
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

function FormularioUsuario({ usuario, onCerrar }: { usuario?: UsuarioListado; onCerrar: () => void }) {
  const qc = useQueryClient();
  const esNuevo = !usuario;
  const { data: tiendas = [] } = useQuery({ queryKey: ["tiendas"], queryFn: () => api<Lugar[]>("/catalogo/tiendas") });
  const { data: zonas = [] } = useQuery({ queryKey: ["zonas"], queryFn: () => api<Lugar[]>("/catalogo/zonas") });

  const form = useForm<ValoresFormulario>({
    resolver: zodResolver(esNuevo ? crearUsuarioSchema : editarUsuarioSchema) as Resolver<ValoresFormulario>,
    defaultValues: {
      nombre: usuario?.nombre ?? "",
      email: usuario?.email ?? "",
      rol: usuario?.rol ?? Rol.ENCARGADO_TIENDA,
      tiendaId: usuario?.tiendaId ?? null,
      zonaId: usuario?.zonaId ?? null,
    },
  });
  const rol = useWatch({ control: form.control, name: "rol" });
  const errores = form.formState.errors;

  const guardar = useMutation({
    mutationFn: (v: ValoresFormulario) =>
      esNuevo
        ? api("/usuarios", { method: "POST", json: v })
        : api(`/usuarios/${usuario.id}`, {
            method: "PATCH",
            json: { nombre: v.nombre, rol: v.rol, tiendaId: v.tiendaId, zonaId: v.zonaId, password: v.password },
          }),
    onSuccess: () => {
      toast.success(esNuevo ? "Usuario registrado" : "Cambios guardados");
      void qc.invalidateQueries({ queryKey: ["usuarios"] });
      onCerrar();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>{esNuevo ? "Registrar usuario" : `Editar a ${usuario.nombre}`}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit((v) => guardar.mutate(v))} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Campo id="nombre" etiqueta="Nombre completo" error={errores.nombre?.message}>
            <Input id="nombre" {...form.register("nombre")} />
          </Campo>
          <Campo id="email" etiqueta="Correo" error={errores.email?.message}>
            <Input id="email" type="email" disabled={!esNuevo} {...form.register("email")} />
          </Campo>
          <Campo id="rol" etiqueta="Rol" error={errores.rol?.message}>
            <Selector id="rol" className="w-full" {...form.register("rol")}>
              {Object.values(Rol).map((r) => (
                <option key={r} value={r}>
                  {ROL_ETIQUETA[r]}
                </option>
              ))}
            </Selector>
          </Campo>
          {rol === Rol.ENCARGADO_TIENDA && (
            <Campo id="tiendaId" etiqueta="Tienda a cargo">
              <Selector id="tiendaId" className="w-full" {...form.register("tiendaId", { setValueAs: aNumero })}>
                <option value="">Elige una tienda…</option>
                {tiendas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </Selector>
            </Campo>
          )}
          {rol === Rol.SUPERVISOR_ZONAL && (
            <Campo id="zonaId" etiqueta="Zona a cargo">
              <Selector id="zonaId" className="w-full" {...form.register("zonaId", { setValueAs: aNumero })}>
                <option value="">Elige una zona…</option>
                {zonas.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.nombre}
                  </option>
                ))}
              </Selector>
            </Campo>
          )}
          <Campo
            id="password"
            etiqueta={esNuevo ? "Contraseña inicial" : "Nueva contraseña (opcional)"}
            error={errores.password?.message}
          >
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              {...form.register("password", { setValueAs: vacioAIndefinido })}
            />
          </Campo>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={guardar.isPending}>
              {esNuevo ? "Registrar" : "Guardar cambios"}
            </Button>
            <Button type="button" variant="outline" onClick={onCerrar}>
              Cancelar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Campo({ id, etiqueta, error, children }: { id: string; etiqueta: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
