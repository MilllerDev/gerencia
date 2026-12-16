"use client";

import type { UsuarioSesion } from "@plaza/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

/** Usuario autenticado (rol, tienda, zona). Se pide una vez y se comparte por caché. */
export function useSesion() {
  return useQuery({ queryKey: ["sesion"], queryFn: () => api<UsuarioSesion>("/auth/me"), staleTime: Infinity });
}
