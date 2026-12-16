import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { loginSchema, type LoginInput, type UsuarioSesion } from '@plaza/shared';
import type { Response } from 'express';
import { Publico, UsuarioActual } from '../../common/auth.decorators.js';
import { COOKIE_SESION } from '../../common/guards.js';
import { AuthService } from './auth.service.js';

const OCHO_HORAS_MS = 8 * 60 * 60 * 1000;

@ApiTags('1. Usuarios y autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Publico()
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: loginSchema }) body: LoginInput, @Res({ passthrough: true }) res: Response) {
    const { token, usuario } = await this.auth.login(body);
    res.cookie(COOKIE_SESION, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: OCHO_HORAS_MS,
      path: '/',
    });
    return usuario;
  }

  @Publico()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(COOKIE_SESION, { path: '/' });
  }

  @Get('me')
  me(@UsuarioActual() usuario: UsuarioSesion): UsuarioSesion {
    return usuario;
  }
}
