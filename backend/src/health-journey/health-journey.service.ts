import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthJourneyService {
  constructor(private prisma: PrismaService) {}

  async getAvailableJourneys() {
    return this.prisma.healthJourney.findMany({
      include: { milestones: true },
    });
  }

  async enroll(userId: string, journeyId: string) {
    const existing = await this.prisma.userJourney.findFirst({
      where: { userId, journeyId, status: 'ACTIVE' },
    });

    if (existing) return existing;

    return this.prisma.userJourney.create({
      data: {
        userId,
        journeyId,
        startDate: new Date(),
        currentMilestone: 0,
        status: 'ACTIVE',
      },
    });
  }

  async getUserJourneys(userId: string) {
    return this.prisma.userJourney.findMany({
      where: { userId },
      include: {
        journey: {
          include: { milestones: true },
        },
      },
    });
  }

  async advanceMilestone(userId: string, userJourneyId: string) {
    const userJourney = await this.prisma.userJourney.findFirst({
      where: { id: userJourneyId, userId },
      include: { journey: { include: { milestones: true } } },
    });

    if (!userJourney) throw new NotFoundException('User journey not found');

    const totalMilestones = userJourney.journey.milestones.length;
    if (userJourney.currentMilestone + 1 >= totalMilestones) {
      return this.prisma.userJourney.update({
        where: { id: userJourneyId },
        data: { status: 'COMPLETED' },
      });
    }

    return this.prisma.userJourney.update({
      where: { id: userJourneyId },
      data: { currentMilestone: userJourney.currentMilestone + 1 },
    });
  }
}
