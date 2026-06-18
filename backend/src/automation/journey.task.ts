import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JourneyService } from './journey.service';

@Injectable()
export class JourneyTask implements OnModuleInit {
  private readonly logger = new Logger(JourneyTask.name);

  constructor(private journeyService: JourneyService) {}

  async onModuleInit() {
    this.logger.log('Seeding initial clinical journeys...');
    await this.journeyService.seedInitialJourneys().catch(e => {
        this.logger.error('Failed to seed journeys', e);
    });
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleCron() {
    this.logger.log('Processing active clinical journey milestones...');
    const delivered = await this.journeyService.processActiveJourneys();
    this.logger.log(`Delivered ${delivered.length} journey notifications.`);
  }

  // Debug method for manual trigger
  async manualTrigger() {
    return this.journeyService.processActiveJourneys();
  }
}
