import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Rol, UsuarioSesion } from '@plaza/shared';
import { ES_PUBLICO, ROLES, type RequestConUsuario } from './auth.decorators.js';

export const COOKIE_SESION = 'plaza_sesion';

export interface JwtPayload extends Omit<UsuarioSesion, 'id'> {
  sub: number;
}

/** Exige un JWT válido (cookie httpOnly o cabecera Bearer) salvo en endpoints @Publico(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const esPublico = this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, [ctx.getHandler(), ctx.getClass()]);
    if (esPublico) return true;

    const req = ctx.switchToHttp().getRequest<RequestConUsuario>();
    const token =
      (req.cookies as Record<string, string> | undefined)?.[COOKIE_SESION] ??
      req.headers.authorization?.replace(/^Bearer /, '');
    if (!token) throw new UnauthorizedException('Inicia sesión');

    try {
      const { sub, nombre, email, rol, tiendaId, zonaId } = await this.jwt.verifyAsync<JwtPayload>(token);
      req.usuario = { id: sub, nombre, email, rol, tiendaId, zonaId };
      return true;
    } catch {
      throw new UnauthorizedException('Sesión vencida o inválida');
    }
  }
}

/** Aplica @Roles(...). Sin decorador, basta con estar autenticado. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (!roles?.length) return true;
    const { usuario } = ctx.switchToHttp().getRequest<RequestConUsuario>();
    if (usuario && roles.includes(usuario.rol)) return true;
    throw new ForbiddenException('Tu rol no tiene acceso a esta opción');
  }
}
