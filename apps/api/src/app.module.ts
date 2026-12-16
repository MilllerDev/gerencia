import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ApiTags } from '@nestjs/swagger';
import { Publico } from './common/auth.decorators.js';
import { DecimalInterceptor } from './common/decimal.interceptor.js';
import { ActivitiesModule } from './modules/activities/activities.module.js';
import { ApprovalsModule } from './modules/approvals/approvals.module.js';
import { AuditModule } from './modules/audit/audit.service.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { IndicatorsModule } from './modules/indicators/indicators.module.js';
import { ProcessesModule } from './modules/processes/processes.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { RequestsModule } from './modules/requests/requests.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { PrismaService } from './prisma/prisma.service.js';

@ApiTags('Salud')
@Controller('salud')
class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Publico()
  @Get()
  async salud() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { ok: true, baseDeDatos: 'conectada', hora: new Date().toISOString() };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuditModule,
    // Los 8 módulos del curso
    AuthModule, // 1. Gestión de usuarios (autenticación y roles)
    UsersModule, // 1. Gestión de usuarios (registro)
    ProcessesModule, // 2. Gestión de procesos
    ActivitiesModule, // 3. Gestión de actividades
    RequestsModule, // 4. Gestión de solicitudes
    ApprovalsModule, // 5. Gestión de aprobaciones
    IndicatorsModule, // 6. Gestión de indicadores
    ReportsModule, // 7. Reportes
    DashboardModule, // 8. Panel de control
    CatalogModule, // Datos maestros
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_INTERCEPTOR, useClass: DecimalInterceptor }],
})
export class AppModule {}
