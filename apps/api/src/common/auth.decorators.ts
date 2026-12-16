import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Rol, UsuarioSesion } from '@plaza/shared';
import type { Request } from 'express';

export const ES_PUBLICO = 'esPublico';
/** Marca un endpoint como accesible sin sesión. */
export const Publico = () => SetMetadata(ES_PUBLICO, true);

export const ROLES = 'roles';
/** Restringe un endpoint a los roles indicados. */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES, roles);

export interface RequestConUsuario extends Request {
  usuario?: UsuarioSesion;
}

/** Inyecta el usuario autenticado en el handler. */
export const UsuarioActual = createParamDecorator((_: unknown, ctx: ExecutionContext): UsuarioSesion => {
  const req = ctx.switchToHttp().getRequest<RequestConUsuario>();
  return req.usuario!;
});
