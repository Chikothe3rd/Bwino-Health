import { Module } from '@nestjs/common';
import { AutomationService } from './automation.service';
import { PrismaModule } from '../prisma/prisma.module';
import { JourneyService } from './journey.service';
import { JourneyTask } from './journey.task';

@Module({
  imports: [PrismaModule],
  providers: [AutomationService, JourneyService, JourneyTask],
  exports: [AutomationService, JourneyService, JourneyTask],
})
export class AutomationModule {}
