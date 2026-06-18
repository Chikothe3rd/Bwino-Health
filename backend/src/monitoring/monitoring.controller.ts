import { Controller, Post, Body, Get, Param, UseGuards, Request, Query } from '@nestjs/common';
import { MonitoringService } from './monitoring.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard'; // Assume global guard or import
import { AddMetricDto } from './dto/add-metric.dto';

@Controller('monitoring')
@UseGuards(JwtAuthGuard)
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  @Post('assign')
  async assignPatient(@Body() data: { patientId: string; doctorId: string }) {
    return this.monitoringService.createAssignment(data.patientId, data.doctorId);
  }

  @Post('note')
  async addNote(@Body() data: { assignmentId: string; content: string }) {
    return this.monitoringService.addNote(data.assignmentId, data.content);
  }

  @Post('note/ai-draft')
  async getAiNoteDraft(@Body() data: { assignmentId: string }) {
    return this.monitoringService.generateAiNoteDraft(data.assignmentId);
  }

  @Post('metric')
  async addMetric(@Request() req: any, @Body() data: AddMetricDto) {
    console.log('DEBUG [MonitoringController]: Received addMetric request:', JSON.stringify(data));
    const patientUserId = data.patientId || req.user?.id || req.user?.sub;
    return this.monitoringService.addHealthMetric(patientUserId, data.type, data.value);
  }

  @Get('metrics/:patientId')
  async getMetrics(@Param('patientId') patientId: string) {
    return this.monitoringService.getMetricsByPatient(patientId);
  }

  @Get('doctor/:doctorId')
  async getAssignments(@Param('doctorId') doctorId: string) {
    return this.monitoringService.getAssignmentsByDoctor(doctorId);
  }

  @Get('patient/:patientId')
  async getPatientAssignments(@Param('patientId') patientId: string) {
    return this.monitoringService.getAssignmentsByPatient(patientId);
  }

  @Get('insight')
  async getHealthInsight(@Request() req: any) {
    const userId = req.user?.userId || req.user?.id || req.user?.sub;
    return this.monitoringService.getHealthInsight(userId);
  }

  @Get('risk-flags/:patientId')
  async getRiskFlags(@Param('patientId') patientId: string) {
    return this.monitoringService.getPatientRiskFlags(patientId);
  }

  @Get('follow-up')
  async getFollowUpQueue(@Request() req: any) {
    const userId = req.user?.userId || req.user?.id || req.user?.sub;
    return this.monitoringService.getFollowUpQueue(userId);
  }

  @Get('patients')
  async getPatients(@Query('query') query?: string) {
    return this.monitoringService.searchPatients(query);
  }

  @Post('resolve/:assignmentId')
  async resolveFollowUp(@Param('assignmentId') assignmentId: string) {
    return this.monitoringService.resolveFollowUp(assignmentId);
  }
}
