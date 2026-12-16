"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput, type UsuarioSesion } from "@plaza/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

/** Cuentas de prueba creadas por apps/api/prisma/seed.ts (datos ficticios). */
const CUENTAS_DEMO = [
  ["gerente", "Gerente general"],
  ["tienda01", "Encargado de tienda T01"],
  ["supervisor1", "Supervisor zona 1"],
  ["cd", "Jefe del CD"],
  ["compras", "Jefe de compras"],
  ["almacen1", "Almacenero"],
  ["inventarios", "Auxiliar de inventarios"],
  ["comite", "Comité de TI"],
  ["admin", "Administrador"],
] as const;

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const ingresar = form.handleSubmit(async (datos) => {
    setError(null);
    try {
      const usuario = await api<UsuarioSesion>("/auth/login", { method: "POST", json: datos });
      queryClient.setQueryData(["sesion"], usuario);
      router.replace("/dashboard");
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <div className="grid w-full max-w-4xl gap-6 md:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Plaza Abastece</CardTitle>
            <CardDescription>Gestión del abastecimiento de Plaza Autoservicios</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={ingresar} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="email">Correo</Label>
                <Input id="email" type="email" autoComplete="username" {...form.register("email")} />
                {form.formState.errors.email && <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Contraseña</Label>
                <Input id="password" type="password" autoComplete="current-password" {...form.register("password")} />
                {form.formState.errors.password && <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>}
              </div>
              {error && <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Ingresando…" : "Ingresar"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="bg-transparent shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Cuentas de demostración</CardTitle>
            <CardDescription>
              Datos ficticios. Correo <code>&lt;usuario&gt;@plaza.test</code>, contraseña <code>Plaza2026!</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1">
            {CUENTAS_DEMO.map(([usuario, rol]) => (
              <button
                key={usuario}
                type="button"
                onClick={() => {
                  form.setValue("email", `${usuario}@plaza.test`);
                  form.setValue("password", "Plaza2026!");
                }}
                className="flex justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
              >
                <span className="font-mono">{usuario}</span>
                <span className="text-muted-foreground">{rol}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
