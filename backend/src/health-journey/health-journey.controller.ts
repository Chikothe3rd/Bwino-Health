import { Controller, Get, Post, Body, UseGuards, Request, Param } from '@nestjs/common';
import { HealthJourneyService } from './health-journey.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('health-journey')
@UseGuards(JwtAuthGuard)
export class HealthJourneyController {
  constructor(private readonly healthJourneyService: HealthJourneyService) {}

  @Get('available')
  getAvailable() {
    return this.healthJourneyService.getAvailableJourneys();
  }

  @Post('enroll')
  enroll(@Request() req, @Body('journeyId') journeyId: string) {
    return this.healthJourneyService.enroll(req.user.userId, journeyId);
  }

  @Get('my-journeys')
  getMyJourneys(@Request() req) {
    return this.healthJourneyService.getUserJourneys(req.user.userId);
  }

  @Post('advance/:id')
  advance(@Request() req, @Param('id') id: string) {
    return this.healthJourneyService.advanceMilestone(req.user.id, id);
  }
}
