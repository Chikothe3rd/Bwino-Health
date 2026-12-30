import {
  Body,
  Controller,
  ForbiddenException,
  Get, Param, Post, Request, UseGuards } from '@nestjs/common';
import { AccessService } from '../access/access.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';
import { PrescriptionsService } from './prescriptions.service';

@Controller('prescriptions')
@UseGuards(JwtAuthGuard)
export class PrescriptionsController {
  constructor(
    private readonly prescriptions: PrescriptionsService,
    private readonly access: AccessService,
  ) {}

  @Post()
  async create(@Request() req, @Body() dto: CreatePrescriptionDto) {
    let consultationId: string | undefined;
    if (dto.consultationId) {
      const consultation = await this.access.requireDoctorConsultation(
        req.user.id,
        dto.consultationId,
      );
      consultationId = consultation.id;
    } else {
      const doctor = await this.access.requireVerifiedDoctor(req.user.id);
      const patient = await this.access.requirePatientAccess(req.user.id, {
        userId: dto.patientUserId ?? '',
      });
      // Seeing your own record is fine; prescribing to yourself is not.
      if (patient.userId === doctor.userId) {
        throw new ForbiddenException('You cannot prescribe to yourself.');
      }
    }
    return this.prescriptions.create(
      consultationId,
      dto.medications,
      dto.instructions,
      dto.pharmacyId,
      dto.patientUserId,
      req.user.id,
    );
  }

  @Get('patient')
  async getMine(@Request() req) {
    const patient = await this.access.requirePatient(req.user.id);
    return this.prescriptions.getByPatient(patient.id);
  }

  @Get('consultation/:id')
  async getByConsultation(@Request() req, @Param('id') id: string) {
    const consultation = await this.access.requireOwnConsultation(req.user.id, id);
    return this.prescriptions.getByConsultation(consultation.id);
  }

  @Get('pharmacy')
  async getForPharmacy(@Request() req) {
    const pharmacy = await this.access.requirePharmacy(req.user.id);
    return this.prescriptions.getByPharmacy(pharmacy.id);
  }

  @Get('patient-history/:patientId')
  async getHistory(@Request() req, @Param('patientId') patientId: string) {
    await this.access.requirePatientAccess(req.user.id, { id: patientId });
    return this.prescriptions.getByPatient(patientId);
  }

  @Post(':id/dispense')
  async dispense(@Request() req, @Param('id') id: string) {
    const pharmacy = await this.access.requirePharmacy(req.user.id);
    return this.prescriptions.dispensePrescription(id, pharmacy.id);
  }
}
