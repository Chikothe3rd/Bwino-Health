import { Module, forwardRef } from '@nestjs/common';
import { TelemedicineGateway } from './telemedicine.gateway';
import { MonitoringModule } from '../monitoring/monitoring.module';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [forwardRef(() => MonitoringModule), AuthModule, PrismaModule],
  providers: [TelemedicineGateway],
  exports: [TelemedicineGateway],
})
export class TelemedicineModule {}

