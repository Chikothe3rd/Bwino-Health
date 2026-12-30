import { Module } from '@nestjs/common';
import { PharmacyService } from './pharmacy.service';
import { PharmacyController } from './pharmacy.controller';
import { PharmacySyncController } from './pharmacy-sync.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { TelemedicineModule } from '../telemedicine/telemedicine.module';
import { NotificationsModule } from '../notifications/notifications.module';

import { ReceiptService } from './receipt.service';
import { PharmacyIntelligenceCron } from './pharmacy-intelligence.cron';
import { PatientIntelligenceService } from './patient-intelligence.service';
import { PatientIntelligenceCron } from './patient-intelligence.cron';
import { PatientIntelligenceController } from './patient-intelligence.controller';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';

import { MedicineImagesController } from './medicine-images.controller';

@Module({
  imports: [PrismaModule, TelemedicineModule, NotificationsModule],
  providers: [PharmacyService, ReceiptService, PharmacyIntelligenceCron, PatientIntelligenceService, PatientIntelligenceCron, AnalyticsService],
  controllers: [MedicineImagesController, PharmacyController, PharmacySyncController, PatientIntelligenceController, AnalyticsController],
  exports: [PharmacyService, ReceiptService, PatientIntelligenceService, AnalyticsService]
})
export class PharmacyModule {}
