/** Cliente HTTP de la web. Todas las llamadas van a /api/* y Next las reenvía a NestJS. */

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function api<T>(ruta: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...resto } = init;
  const res = await fetch(`/api${ruta}`, {
    credentials: "include",
    ...resto,
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : resto.body,
  });

  if (res.status === 401 && typeof window !== "undefined" && !ruta.startsWith("/auth/login")) {
    // Recarga completa a propósito: descarta la caché del usuario anterior.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }
  if (!res.ok) {
    const cuerpo = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const mensaje = Array.isArray(cuerpo?.message) ? cuerpo.message.join(" · ") : (cuerpo?.message ?? res.statusText);
    throw new ApiError(mensaje, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
