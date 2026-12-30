import { Controller, Post, Get, Body, UseGuards, Request, Param, Delete } from '@nestjs/common';
import { SchedulingService } from './scheduling.service';
import { AccessService } from '../access/access.service';
import { BookSlotDto, CancelDto, CreateSlotDto, RescheduleDto, ScheduleCallDto } from './dto/scheduling.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('scheduling')
export class SchedulingController {
  constructor(
    private readonly schedulingService: SchedulingService,
    private readonly access: AccessService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('slots')
  async createSlot(@Request() req, @Body() body: CreateSlotDto) {
    // Basic role check or separate endpoint for doctors
    const doctor = await this.access.requireDoctor(req.user.id);
    return this.schedulingService.createSlot(doctor.id, new Date(body.startTime), new Date(body.endTime));
  }

  @Get('slots/:doctorId')
  async getAvailableSlots(@Param('doctorId') doctorId: string) {
    return this.schedulingService.getAvailableSlots(doctorId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('my-slots')
  async getMySlots(@Request() req) {
      const doctor = await this.access.requireDoctor(req.user.id);
      return this.schedulingService.getDoctorSlots(doctor.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('book/:slotId')
  async bookSlot(@Request() req, @Param('slotId') slotId: string, @Body() body: BookSlotDto) {
      const patient = await this.access.requirePatient(req.user.id);

      return this.schedulingService.bookSlot(slotId, patient.id, body.patientNotes);
  }

  @UseGuards(JwtAuthGuard)
  @Get('patient-consultations')
  async getPatientConsultations(@Request() req) {
      const patient = await this.access.requirePatient(req.user.id);
      return this.schedulingService.getPatientConsultations(patient.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('schedule-call')
  async scheduleCall(@Request() req, @Body() body: ScheduleCallDto) {
      const patient = await this.access.requirePatient(req.user.id);
      return this.schedulingService.schedulePatientCall(patient.id, body.doctorId, new Date(body.scheduledFor), body.patientNotes);
  }

  @UseGuards(JwtAuthGuard)
  @Get('doctor-consultations')
  async getDoctorConsultations(@Request() req) {
      const doctor = await this.access.requireDoctor(req.user.id);
      return this.schedulingService.getDoctorConsultations(doctor.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('consultations/:id/confirm')
  async confirmAppointment(@Request() req, @Param('id') id: string) {
      const own = await this.access.requireDoctorConsultation(req.user.id, id);
      return this.schedulingService.confirmAppointment(own.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('consultations/:id/cancel')
  async cancelAppointment(@Request() req, @Param('id') id: string, @Body() body: CancelDto) {
      const own = await this.access.requireOwnConsultation(req.user.id, id);
      return this.schedulingService.cancelAppointment(own.id, req.user.id, body?.reason);
  }

  @UseGuards(JwtAuthGuard)
  @Post('consultations/:id/reschedule')
  async rescheduleAppointment(@Request() req, @Param('id') id: string, @Body() body: RescheduleDto) {
      const own = await this.access.requireOwnConsultation(req.user.id, id);
      return this.schedulingService.rescheduleAppointment(own.id, req.user.id, new Date(body.scheduledFor), body.slotId);
  }

  // Doctor removes an unbooked availability slot
  @UseGuards(JwtAuthGuard)
  @Delete('slots/:id')
  async deleteSlot(@Request() req, @Param('id') slotId: string) {
    const doctor = await this.access.requireDoctor(req.user.id);
    return this.schedulingService.deleteSlot(doctor.id, slotId);
  }
}
