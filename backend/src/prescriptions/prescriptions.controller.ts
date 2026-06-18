import { Controller, Post, Get, Body, UseGuards, Request, Param } from '@nestjs/common';
import { PrescriptionsService } from './prescriptions.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('prescriptions')
export class PrescriptionsController {
  constructor(private readonly prescriptionsService: PrescriptionsService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(
    @Body()
    body: {
      consultationId?: string;
      patientUserId?: string;
      medications: any[];
      instructions?: string;
      pharmacyId?: string;
    },
  ) {
    return this.prescriptionsService.create(
      body.consultationId,
      body.medications,
      body.instructions,
      body.pharmacyId,
      body.patientUserId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('patient')
  async getMyPrescriptions(@Request() req) {
    // Assuming patient ID is in req.user.patientProfileId or similar
    // For now, use user ID and find patient profile
    const user = await this.prescriptionsService['prisma'].user.findUnique({
        where: { id: req.user.id || req.user.sub },
        include: { patientProfile: true }
    });
    if (!user?.patientProfile) throw new Error('Patient profile not found');
    return this.prescriptionsService.getByPatient(user.patientProfile.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('consultation/:id')
  async getByConsultation(@Param('id') id: string) {
    return this.prescriptionsService.getByConsultation(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('pharmacy')
  async getPharmacyPrescriptions(@Request() req) {
    const user = await this.prescriptionsService['prisma'].user.findUnique({
        where: { id: req.user.id || req.user.sub },
        include: { pharmacyProfile: true }
    });
    if (!user?.pharmacyProfile) throw new Error('Pharmacy profile not found');
    return this.prescriptionsService.getByPharmacy(user.pharmacyProfile.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('patient-history/:patientId')
  async getPatientPrescriptions(@Param('patientId') patientId: string) {
    return this.prescriptionsService.getByPatient(patientId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/dispense')
  async dispensePrescription(@Param('id') id: string) {
    return this.prescriptionsService.dispensePrescription(id);
  }
}
