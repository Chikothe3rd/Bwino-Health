import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';

@Injectable()
export class PatientIntelligenceCron {
  private readonly logger = new Logger(PatientIntelligenceCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly realtime: TelemedicineGateway,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async checkRefillReminders() {
    this.logger.log('Checking refill reminders...');
    try {
      const now = new Date();
      // Reminders due within the next 3 days
      const threeDaysOut = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

      const dueReminders = await this.prisma.refillReminder.findMany({
        where: {
          isActive: true,
          nextRefillDate: {
            lte: threeDaysOut,
            gte: now, // Only if it hasn't passed yet (past ones should have already fired)
          },
        },
        include: { patient: { include: { user: true } } },
      });

      for (const reminder of dueReminders) {
        if (!reminder.patient.userId) continue;

        const daysUntil = Math.max(0, Math.ceil((reminder.nextRefillDate.getTime() - now.getTime()) / (1000 * 3600 * 24)));
        const timeframe = daysUntil === 0 ? 'today' : `in ${daysUntil} day(s)`;

        const message = `Your refill for ${reminder.medicineName} is due ${timeframe}.`;

        await this.notifications.send(
          reminder.patient.userId,
          'Refill Reminder',
          message,
          'GENERAL'
        );

        this.realtime.emitToUser(reminder.patient.userId, 'refill-reminder-alert', {
           message,
           medicineName: reminder.medicineName,
           daysUntil
        });
      }
      this.logger.log('Finished checking refill reminders.');
    } catch (error) {
      this.logger.error('Failed to check refill reminders', error);
    }
  }

  @Cron(CronExpression.EVERY_HOUR)
  async checkAvailabilityAlerts() {
     // Here we'd cross reference MedicineAlerts with Medicine stock.
     // In a real world scenario, this might be triggered by inventory syncs instead of a cron.
     // For this iteration, we'll use a polling cron.
     try {
         const activeAlerts = await this.prisma.medicineAlert.findMany({
             where: { isActive: true },
             include: { patient: { include: { user: true } } }
         });

         for (const alert of activeAlerts) {
             // Look for pharmacies that have this medicine in stock
             let matches = await this.prisma.medicine.findMany({
                 where: {
                     name: { equals: alert.medicineName, mode: 'insensitive' },
                     stock: { gt: 0 }
                 },
                 include: { pharmacy: true }
             });

             if (alert.pharmacyId) {
                 matches = matches.filter(m => m.pharmacyId === alert.pharmacyId);
             }

             if (matches.length > 0) {
                 // Found it in stock!
                 const pharmacyName = matches[0].pharmacy.name;
                 const message = `${alert.medicineName} is now in stock at ${pharmacyName}!`;

                 if (alert.patient.userId) {
                    await this.notifications.send(
                        alert.patient.userId,
                        'Medicine Available',
                        message,
                        'GENERAL'
                    );

                    this.realtime.emitToUser(alert.patient.userId, 'medicine-available-alert', {
                        message,
                        medicineName: alert.medicineName,
                        pharmacyId: matches[0].pharmacyId
                    });
                 }

                 // Mark as notified / inactive
                 await this.prisma.medicineAlert.update({
                     where: { id: alert.id },
                     data: { isActive: false, notifiedAt: new Date() }
                 });
             }
         }
     } catch (error) {
         this.logger.error('Failed to check availability alerts', error);
     }
  }
}
