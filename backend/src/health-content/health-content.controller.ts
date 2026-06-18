import { Controller, Get } from '@nestjs/common';
import { HealthContentService } from './health-content.service';

@Controller('health-content')
export class HealthContentController {
  constructor(private healthContentService: HealthContentService) {}

  @Get('sync')
  async sync() {
    return this.healthContentService.getSyncContent();
  }
}
