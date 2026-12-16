"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput, type UsuarioSesion } from "@plaza/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LogoPlaza } from "@/components/logo-plaza";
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
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(60rem_28rem_at_50%_-8%,oklch(0.75_0.17_62/0.25),transparent),radial-gradient(40rem_26rem_at_100%_100%,oklch(0.52_0.22_25/0.12),transparent)] p-4 py-10">
      <div className="w-full max-w-lg space-y-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoPlaza className="w-52" />
          <p className="text-sm text-muted-foreground">Gestión del abastecimiento de tiendas</p>
        </div>

        <Card className="overflow-hidden pt-0 shadow-lg">
          <div className="h-1.5 bg-gradient-to-r from-[var(--marca-rojo)] to-[var(--marca-naranja)]" />
          <CardHeader>
            <CardTitle className="text-xl">Iniciar sesión</CardTitle>
            <CardDescription>Ingresa con tu correo y contraseña</CardDescription>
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

        <Card className="bg-card/70 shadow-none backdrop-blur">
          <CardHeader>
            <CardTitle className="text-base">Cuentas de demostración</CardTitle>
            <CardDescription>
              Datos ficticios. Correo <code>&lt;usuario&gt;@plaza.test</code>, contraseña <code>Plaza2026!</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CUENTAS_DEMO.map(([usuario, rol]) => (
              <button
                key={usuario}
                type="button"
                onClick={() => {
                  form.setValue("email", `${usuario}@plaza.test`);
                  form.setValue("password", "Plaza2026!");
                }}
                className="rounded-md border px-2.5 py-1.5 text-left transition-colors hover:border-[var(--marca-naranja)] hover:bg-accent hover:text-accent-foreground"
              >
                <span className="block font-mono text-sm font-medium">{usuario}</span>
                <span className="block text-xs text-muted-foreground">{rol}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
