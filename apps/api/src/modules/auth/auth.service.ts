import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { LoginInput, UsuarioSesion } from '@plaza/shared';
import type { JwtPayload } from '../../common/guards.js';
import { verificarPassword } from '../../common/password.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login({ email, password }: LoginInput): Promise<{ token: string; usuario: UsuarioSesion }> {
    const u = await this.prisma.usuario.findUnique({ where: { email: email.toLowerCase() } });
    if (!u || !u.activo || !(await verificarPassword(password, u.passwordHash))) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }
    await this.prisma.usuario.update({ where: { id: u.id }, data: { ultimoAcceso: new Date() } });

    const usuario: UsuarioSesion = {
      id: u.id,
      nombre: u.nombre,
      email: u.email,
      rol: u.rol,
      tiendaId: u.tiendaId,
      zonaId: u.zonaId,
    };
    const { id, ...resto } = usuario;
    const payload: JwtPayload = { sub: id, ...resto };
    return { token: await this.jwt.signAsync(payload), usuario };
  }
}
