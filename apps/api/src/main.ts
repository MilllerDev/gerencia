import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule, type StandardSchemaConverter } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { z } from 'zod';
import { AppModule } from './app.module.js';

/**
 * Swagger no sabe representar `z.coerce.date()` en JSON Schema y hacía fallar todo el documento
 * (HTTP 500 en /api/docs-json). Aquí las fechas se documentan como `date-time` y cualquier otro
 * tipo sin equivalente se muestra como libre, en lugar de romper la documentación.
 */
const convertirZodAOpenApi: StandardSchemaConverter = (schema, { schemaType }) => {
  if (!(schema && typeof schema === 'object' && '_zod' in schema)) return undefined;
  const { $schema: _omitido, ...json } = z.toJSONSchema(schema as z.ZodType, {
    target: 'openapi-3.0',
    io: schemaType,
    unrepresentable: 'any',
    override: ({ zodSchema, jsonSchema }) => {
      if (zodSchema._zod.def.type === 'date') {
        jsonSchema.type = 'string';
        jsonSchema.format = 'date-time';
      }
    },
  });
  return { schema: json };
};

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
  SwaggerModule.setup('api/docs', app, () =>
    SwaggerModule.createDocument(app, swagger, { standardSchemaConverter: convertirZodAOpenApi }),
  );

  const puerto = Number(process.env.PORT ?? 4000);
  await app.listen(puerto);
  console.log(`API lista en http://localhost:${puerto}/api · documentación en /api/docs`);
}
await bootstrap();
