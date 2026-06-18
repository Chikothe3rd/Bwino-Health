import { Module, forwardRef } from '@nestjs/common';
import { MonitoringService } from './monitoring.service';
import { MonitoringController } from './monitoring.controller';
import { PrismaService } from '../prisma/prisma.service';
import { AiModule } from '../ai/ai.module';
import { TelemedicineModule } from '../telemedicine/telemedicine.module';

@Module({
  imports: [AiModule, forwardRef(() => TelemedicineModule)],
  providers: [MonitoringService, PrismaService],
  controllers: [MonitoringController],
  exports: [MonitoringService],
})
export class MonitoringModule {}
