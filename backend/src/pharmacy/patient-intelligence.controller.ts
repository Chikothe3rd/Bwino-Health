import { Controller, Get, Post, Delete, Patch, Body, Param, UseGuards, Request } from '@nestjs/common';
import { PatientIntelligenceService } from './patient-intelligence.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('patient-intelligence')
@UseGuards(JwtAuthGuard)
export class PatientIntelligenceController {
  constructor(private readonly patientIntelligenceService: PatientIntelligenceService) {}

  @Post('alerts')
  createAlert(@Request() req, @Body() body: { medicineName: string; pharmacyId?: string }) {
    return this.patientIntelligenceService.createAvailabilityAlert(req.user.userId, body.medicineName, body.pharmacyId);
  }

  @Get('alerts')
  getAlerts(@Request() req) {
    return this.patientIntelligenceService.getAvailabilityAlerts(req.user.userId);
  }

  @Delete('alerts/:id')
  deleteAlert(@Request() req, @Param('id') id: string) {
    return this.patientIntelligenceService.deleteAvailabilityAlert(req.user.userId, id);
  }

  @Post('reminders')
  createReminder(@Request() req, @Body() body: { medicineName: string; intervalDays: number; lastRefillDate: string }) {
    return this.patientIntelligenceService.createRefillReminder(req.user.userId, body.medicineName, body.intervalDays, body.lastRefillDate);
  }

  @Get('reminders')
  getReminders(@Request() req) {
    return this.patientIntelligenceService.getRefillReminders(req.user.userId);
  }

  @Patch('reminders/:id')
  updateReminder(@Request() req, @Param('id') id: string, @Body() body: { action: 'FILLED' | 'CANCELLED' }) {
    return this.patientIntelligenceService.updateRefillReminder(req.user.userId, id, body.action);
  }

  @Get('adherence')
  getAdherence(@Request() req) {
    return this.patientIntelligenceService.getAdherenceReport(req.user.userId);
  }

  @Patch('preferred-pharmacy')
  updatePreferredPharmacy(@Request() req, @Body() body: { pharmacyId: string }) {
    return this.patientIntelligenceService.updatePreferredPharmacy(req.user.userId, body.pharmacyId);
  }
}
