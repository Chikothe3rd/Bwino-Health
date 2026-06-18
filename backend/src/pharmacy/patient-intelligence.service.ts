import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';

@Injectable()
export class PatientIntelligenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly realtime: TelemedicineGateway,
  ) {}

  async createAvailabilityAlert(userId: string, medicineName: string, pharmacyId?: string) {
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });

    if (!patientProfile) {
      throw new Error('Patient profile not found');
    }

    const alert = await this.prisma.medicineAlert.create({
      data: {
        patientId: patientProfile.id,
        medicineName,
        pharmacyId,
      },
    });

    return alert;
  }

  async getAvailabilityAlerts(userId: string) {
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });

    if (!patientProfile) return [];

    return this.prisma.medicineAlert.findMany({
      where: { patientId: patientProfile.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRefillReminder(userId: string, medicineName: string, intervalDays: number, lastRefillDate: string) {
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });

    if (!patientProfile) {
      throw new Error('Patient profile not found');
    }

    const lastDate = new Date(lastRefillDate);
    const nextDate = new Date(lastDate.getTime() + intervalDays * 24 * 60 * 60 * 1000);

    const reminder = await this.prisma.refillReminder.create({
      data: {
        patientId: patientProfile.id,
        medicineName,
        intervalDays,
        lastRefillDate: lastDate,
        nextRefillDate: nextDate,
      },
    });

    return reminder;
  }

  async getRefillReminders(userId: string) {
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });

    if (!patientProfile) return [];

    return this.prisma.refillReminder.findMany({
      where: { patientId: patientProfile.id },
      orderBy: { nextRefillDate: 'asc' },
    });
  }

  async updateRefillReminder(userId: string, reminderId: string, action: 'FILLED' | 'CANCELLED') {
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });

    if (!patientProfile) throw new Error('Patient profile not found');

    if (action === 'CANCELLED') {
      return this.prisma.refillReminder.update({
        where: { id: reminderId },
        data: { isActive: false },
      });
    }

    if (action === 'FILLED') {
      const reminder = await this.prisma.refillReminder.findUnique({ where: { id: reminderId } });
      if (!reminder) throw new Error('Reminder not found');

      const now = new Date();
      const nextDate = new Date(now.getTime() + reminder.intervalDays * 24 * 60 * 60 * 1000);

      return this.prisma.refillReminder.update({
        where: { id: reminderId },
        data: {
          lastRefillDate: now,
          nextRefillDate: nextDate,
        },
      });
    }
  }

  async deleteAvailabilityAlert(userId: string, alertId: string) {
    return this.prisma.medicineAlert.delete({
      where: { id: alertId },
    });
  }

  async updatePreferredPharmacy(userId: string, pharmacyId: string) {
    return this.prisma.patientProfile.update({
      where: { userId },
      data: { preferredPharmacyId: pharmacyId },
    });
  }

  async getAdherenceReport(userId: string) {
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId },
      include: {
        refillReminders: true,
      }
    });

    if (!patientProfile) return { score: 0, details: [] };

    // Simple adherence logic: percentage of refill reminders that were filled on time.
    // For demonstration, let's just generate a plausible score based on active reminders
    // In reality, this would cross-reference Orders and Prescriptions to see if meds were purchased on time
    
    let score = 100;
    const now = new Date();

    const pastDue = patientProfile.refillReminders.filter(
      (r) => r.isActive && r.nextRefillDate < now
    );

    if (patientProfile.refillReminders.length > 0) {
       score = Math.max(0, 100 - (pastDue.length * 15)); // subtract 15 points per past due
    }

    return {
      score,
      pastDueCount: pastDue.length,
      activeReminders: patientProfile.refillReminders.filter(r => r.isActive).length
    };
  }
}
