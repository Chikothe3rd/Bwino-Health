import { Controller, Post, Get, Body, UseGuards, Request, Param, Delete } from '@nestjs/common';
import { SchedulingService } from './scheduling.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('scheduling')
export class SchedulingController {
  constructor(private readonly schedulingService: SchedulingService) {}

  @UseGuards(JwtAuthGuard)
  @Post('slots')
  async createSlot(@Request() req, @Body() body: { startTime: string, endTime: string }) {
    // Basic role check or separate endpoint for doctors
    const user = await this.schedulingService['prisma'].user.findUnique({
        where: { id: req.user.id || req.user.sub },
        include: { doctorProfile: true }
    });
    if (!user?.doctorProfile) throw new Error('Doctor profile not found');
    return this.schedulingService.createSlot(user.doctorProfile.id, new Date(body.startTime), new Date(body.endTime));
  }

  @Get('slots/:doctorId')
  async getAvailableSlots(@Param('doctorId') doctorId: string) {
    return this.schedulingService.getAvailableSlots(doctorId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('my-slots')
  async getMySlots(@Request() req) {
      const user = await this.schedulingService['prisma'].user.findUnique({
          where: { id: req.user.id || req.user.sub },
          include: { doctorProfile: true }
      });
      if (!user?.doctorProfile) throw new Error('Doctor profile not found');
      return this.schedulingService.getDoctorSlots(user.doctorProfile.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('book/:slotId')
  async bookSlot(@Request() req, @Param('slotId') slotId: string, @Body() body: { doctorId: string, patientNotes?: string }) {
      const user = await this.schedulingService['prisma'].user.findUnique({
          where: { id: req.user.id || req.user.sub },
          include: { patientProfile: true }
      });
      if (!user?.patientProfile) throw new Error('Patient profile not found');

      const slot = await (this.schedulingService['prisma'] as any).availabilitySlot.findUnique({
          where: { id: slotId }
      });
      if (!slot || slot.isBooked) throw new Error('Slot not available');

      const consultation = await (this.schedulingService['prisma'] as any).consultation.create({
          data: {
              patientId: user.patientProfile.id,
              doctorId: body.doctorId,
              status: 'SCHEDULED',
              scheduledFor: slot.startTime,
              patientNotes: body.patientNotes,
              availabilitySlotId: slotId
          }
      });

      return this.schedulingService.bookSlot(slotId, consultation.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('patient-consultations')
  async getPatientConsultations(@Request() req) {
      const user = await this.schedulingService['prisma'].user.findUnique({
          where: { id: req.user.id || req.user.sub },
          include: { patientProfile: true }
      });
      if (!user?.patientProfile) throw new Error('Patient profile not found');
      return this.schedulingService.getPatientConsultations(user.patientProfile.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('schedule-call')
  async scheduleCall(@Request() req, @Body() body: { doctorId: string, scheduledFor: string, patientNotes?: string }) {
      const user = await this.schedulingService['prisma'].user.findUnique({
          where: { id: req.user.id || req.user.sub },
          include: { patientProfile: true }
      });
      if (!user?.patientProfile) throw new Error('Patient profile not found');
      return this.schedulingService.schedulePatientCall(user.patientProfile.id, body.doctorId, new Date(body.scheduledFor), body.patientNotes);
  }

  @UseGuards(JwtAuthGuard)
  @Get('doctor-consultations')
  async getDoctorConsultations(@Request() req) {
      const user = await this.schedulingService['prisma'].user.findUnique({
          where: { id: req.user.id || req.user.sub },
          include: { doctorProfile: true }
      });
      if (!user?.doctorProfile) throw new Error('Doctor profile not found');
      return this.schedulingService.getDoctorConsultations(user.doctorProfile.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('consultations/:id/confirm')
  async confirmAppointment(@Param('id') id: string) {
      return this.schedulingService.confirmAppointment(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('consultations/:id/cancel')
  async cancelAppointment(@Param('id') id: string, @Body() body: { reason?: string }) {
      return this.schedulingService.cancelAppointment(id, body.reason);
  }

  @UseGuards(JwtAuthGuard)
  @Post('consultations/:id/reschedule')
  async rescheduleAppointment(@Param('id') id: string, @Body() body: { scheduledFor: string, slotId?: string }) {
      return this.schedulingService.rescheduleAppointment(id, new Date(body.scheduledFor), body.slotId);
  }

  // Doctor removes an unbooked availability slot
  @UseGuards(JwtAuthGuard)
  @Delete('slots/:id')
  async deleteSlot(@Request() req, @Param('id') slotId: string) {
    const user = await this.schedulingService['prisma'].user.findUnique({
      where: { id: req.user.id || req.user.sub },
      include: { doctorProfile: true },
    });
    if (!user?.doctorProfile) throw new Error('Doctor profile not found');
    return this.schedulingService.deleteSlot(user.doctorProfile.id, slotId);
  }
}
