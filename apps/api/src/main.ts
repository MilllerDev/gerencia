import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // La web llama a /api/* a través del proxy de Next (mismo origen), así que no hace falta CORS
  // en desarrollo. Se habilita igual para el origen de la web por si se llama directo.
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000', credentials: true });
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  // Valida @Body/@Query/@Param con los esquemas zod de @plaza/shared.
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  const swagger = new DocumentBuilder()
    .setTitle('Plaza Autoservicios · Sistema de abastecimiento')
    .setDescription('API del sistema de gestión de procesos, solicitudes, aprobaciones e indicadores')
    .setVersion('0.1.0')
    .addCookieAuth('plaza_sesion')
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, swagger));

  const puerto = Number(process.env.PORT ?? 4000);
  await app.listen(puerto);
  console.log(`API lista en http://localhost:${puerto}/api · documentación en /api/docs`);
}
await bootstrap();
