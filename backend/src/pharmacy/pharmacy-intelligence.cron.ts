import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';

@Injectable()
export class PharmacyIntelligenceCron {
  private readonly logger = new Logger(PharmacyIntelligenceCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly realtime: TelemedicineGateway,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async checkInventoryHealth() {
    this.logger.log('Running daily inventory health check...');
    
    try {
      const pharmacies = await this.prisma.pharmacyProfile.findMany({
        include: { medicines: true },
      });

      for (const pharmacy of pharmacies) {
        if (!pharmacy.userId) continue;

        const defaultReorderLevel = pharmacy.defaultReorderLevel ?? 10;

        const lowStockMedicines = pharmacy.medicines.filter(
          (m) => m.stock > 0 && m.stock <= (m.reorderLevel ?? defaultReorderLevel)
        );

        const outOfStockMedicines = pharmacy.medicines.filter((m) => m.stock <= 0);

        const now = new Date();
        const ninetyDaysOut = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
        const expiringSoonMedicines = pharmacy.medicines.filter(
          (m) => m.expiresAt && m.expiresAt <= ninetyDaysOut && m.expiresAt > now
        );
        const expiredMedicines = pharmacy.medicines.filter(
          (m) => m.expiresAt && m.expiresAt <= now
        );

        const messages: string[] = [];

        if (lowStockMedicines.length > 0) {
           messages.push(`${lowStockMedicines.length} items are running low on stock.`);
        }
        if (outOfStockMedicines.length > 0) {
           messages.push(`${outOfStockMedicines.length} items are completely out of stock.`);
        }
        if (expiringSoonMedicines.length > 0) {
           messages.push(`${expiringSoonMedicines.length} items are expiring within 90 days.`);
        }
        if (expiredMedicines.length > 0) {
           messages.push(`${expiredMedicines.length} items have expired.`);
        }

        if (messages.length > 0) {
           const alertMessage = messages.join(' ');
           await this.notifications.send(
             pharmacy.userId,
             'Daily Inventory Alert',
             alertMessage,
             'GENERAL'
           );
           
           this.realtime.emitToUser(pharmacy.userId, 'low-stock-alert', {
              message: alertMessage,
              lowStockCount: lowStockMedicines.length,
              outOfStockCount: outOfStockMedicines.length,
              expiringSoonCount: expiringSoonMedicines.length
           });
        }
      }
      this.logger.log('Completed daily inventory health check.');
    } catch (error) {
      this.logger.error('Failed to run daily inventory health check', error);
    }
  }
}
