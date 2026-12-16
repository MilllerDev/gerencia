import 'dotenv/config';
import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

/** Requiere la base de datos levantada y sembrada (pnpm db:up && pnpm db:reset). */
describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/salud responde sin sesión', () => request(app.getHttpServer()).get('/api/salud').expect(200));

  it('GET /api/solicitudes exige sesión', () => request(app.getHttpServer()).get('/api/solicitudes').expect(401));

  it('login inválido responde 400 con mensaje de validación', () =>
    request(app.getHttpServer()).post('/api/auth/login').send({ email: 'no-es-correo', password: '1' }).expect(400));

  it('login correcto entrega cookie y permite ver el panel', async () => {
    const agente = request.agent(app.getHttpServer());
    await agente.post('/api/auth/login').send({ email: 'gerente@plaza.test', password: 'Plaza2026!' }).expect(200);
    const res = await agente.get('/api/dashboard').expect(200);
    expect(res.body.kpis).toHaveLength(9);
  });
});
