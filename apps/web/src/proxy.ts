import { NextResponse, type NextRequest } from "next/server";

/** Mismo nombre que COOKIE_SESION en apps/api/src/common/guards.ts */
const COOKIE_SESION = "plaza_sesion";

/**
 * Chequeo optimista: si no hay cookie de sesión, manda al login.
 * La autorización real (token válido, rol) la hace siempre la API.
 */
export function proxy(request: NextRequest) {
  const conSesion = request.cookies.has(COOKIE_SESION);
  const enLogin = request.nextUrl.pathname === "/login";

  if (!conSesion && !enLogin) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (conSesion && enLogin) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Los archivos estáticos de /public (el logo) deben cargar también sin sesión, en el login.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|logo-plaza.svg).*)"],
};
