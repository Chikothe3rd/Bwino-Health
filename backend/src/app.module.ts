import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ConsultationsModule } from './consultations/consultations.module';
import { AiModule } from './ai/ai.module';
import { PrismaModule } from './prisma/prisma.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { ScheduleModule } from '@nestjs/schedule';
import { TelemedicineModule } from './telemedicine/telemedicine.module';
import { PrescriptionsModule } from './prescriptions/prescriptions.module';
import { SchedulingModule } from './scheduling/scheduling.module';
import { AutomationModule } from './automation/automation.module';
import { PharmacyModule } from './pharmacy/pharmacy.module';
import { NotificationsModule } from './notifications/notifications.module';
import { HealthVaultModule } from './health-vault/health-vault.module';
import { HealthContentModule } from './health-content/health-content.module';
import { HealthJourneyModule } from './health-journey/health-journey.module';
import { AuditModule } from './audit/audit.module';
import { AdminModule } from './admin/admin.module';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AccessModule } from './access/access.module';
import { validateEnv } from './config/env';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),
    PrismaModule,
    AccessModule,
    AuthModule,
    UsersModule,
    ConsultationsModule,
    AiModule,
    MonitoringModule,
    TelemedicineModule,
    PrescriptionsModule,
    SchedulingModule,
    AutomationModule,
    PharmacyModule,
    NotificationsModule,
    HealthVaultModule,
    HealthContentModule,
    HealthJourneyModule,
    AuditModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

