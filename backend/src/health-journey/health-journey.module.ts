import { Module } from '@nestjs/common';
import { HealthJourneyService } from './health-journey.service';
import { HealthJourneyController } from './health-journey.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [HealthJourneyService],
  controllers: [HealthJourneyController],
  exports: [HealthJourneyService],
})
export class HealthJourneyModule {}
