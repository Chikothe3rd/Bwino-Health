import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JourneyService {
  constructor(private prisma: PrismaService) {}

  async enroll(userId: string, journeyId: string) {
    return this.prisma.userJourney.create({
      data: {
        userId,
        journeyId,
        startDate: new Date(),
        status: 'ACTIVE'
      }
    });
  }

  async processActiveJourneys() {
    const batchSize = 50;
    let skip = 0;
    let hasMore = true;
    const allNotifications: any[] = [];

    while (hasMore) {
      const activeJourneys = await this.prisma.userJourney.findMany({
        where: { status: 'ACTIVE' },
        include: {
          journey: {
            include: { milestones: true }
          }
        },
        skip: skip,
        take: batchSize,
      });

      if (activeJourneys.length === 0) {
        hasMore = false;
        break;
      }

      for (const sub of activeJourneys) {
        const now = new Date();
        const start = new Date(sub.startDate);
        const diffWeeks = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 7));

        // Find the milestone for this week offset
        const milestones = sub.journey.milestones.filter((m: any) => m.weekOffset === diffWeeks);
        
        for (const m of milestones) {
          const oneWeekAgo = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
          
          if (!sub.lastNotifiedAt || sub.lastNotifiedAt < oneWeekAgo) {
            await this.prisma.notification.create({
              data: {
                userId: sub.userId,
                title: `Journey Milestone: ${m.title}`,
                message: m.content + (m.recommendedAction ? `\nAction Needed: ${m.recommendedAction}` : ''),
                type: 'HEALTH_JOURNEY'
              }
            });

            await this.prisma.userJourney.update({
              where: { id: sub.id },
              data: { 
                  currentMilestone: m.weekOffset,
                  lastNotifiedAt: new Date()
              }
            });
            
            allNotifications.push({ userId: sub.userId, milestone: m.title });
          }
        }
      }

      skip += batchSize;
      if (activeJourneys.length < batchSize) {
        hasMore = false;
      }
    }

    return allNotifications;
  }

  async seedInitialJourneys() {
    const count = await this.prisma.healthJourney.count();
    if (count > 0) return;

    // 1. Maternal Health
    const maternal = await this.prisma.healthJourney.create({
      data: {
        name: 'Maternal Health (The First 1,000 Days)',
        description: 'Guided care from conception to birth.',
        category: 'MATERNAL',
        milestones: {
          create: [
            { title: 'Welcome to your Journey', content: 'Ensure you are taking Folic Acid and Iron supplements daily.', weekOffset: 0, recommendedAction: 'Schedule your first Antenatal Care (ANC) visit.' },
            { title: 'First Trimester Triage', content: 'Expect early symptoms like morning sickness. Stay hydrated.', weekOffset: 8, recommendedAction: 'Register at your local clinic for birth preparation.' },
            { title: 'Mid-Pregnancy Milestone', content: 'Your baby is growing rapidly. It is time for a detailed developmental scan.', weekOffset: 20 },
            { title: 'Preparation for Delivery', content: 'Finalize your birth plan and emergency transport.', weekOffset: 34, recommendedAction: 'Purchase a clean birth kit.' }
          ]
        }
      }
    });

    // 2. Childhood Nutrition
    await this.prisma.healthJourney.create({
      data: {
        name: 'Childhood Nutrition',
        description: 'Optimal growth tips for your child\'s first 2 years.',
        category: 'CHILD_HEALTH',
        milestones: {
          create: [
            { title: 'Exclusive Breastfeeding', content: 'Only breast milk for the first 6 months. No water needed.', weekOffset: 0 },
            { title: 'Introduction to Solids', content: 'Begin complementary feeding with vitamin-rich cereals and porridge.', weekOffset: 24, recommendedAction: 'Visit clinic for Vitamin A supplementation.' }
          ]
        }
      }
    });

    // 3. Adulthood Nutrition
    await this.prisma.healthJourney.create({
      data: {
        name: 'Adulthood Nutrition & Wellness',
        description: 'Healthy living for long-term vitality.',
        category: 'ADULT_NUTRITION',
        milestones: {
          create: [
            { title: 'Healthy Heart Basics', content: 'Reduce salt intake and increase fiber from local vegetables like Zambian rape and kale.', weekOffset: 0 },
            { title: 'Metabolic Balance', content: 'Stay active for 30 minutes a day. Prioritize lean proteins and whole grains.', weekOffset: 4 }
          ]
        }
      }
    });

    return { maternal };
  }
}
