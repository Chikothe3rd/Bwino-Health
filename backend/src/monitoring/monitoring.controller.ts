import { Controller, Post, Body, Get, Param, UseGuards, Request, Query } from '@nestjs/common';
import { MonitoringService } from './monitoring.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard'; // Assume global guard or import
import { AddMetricDto } from './dto/add-metric.dto';
import { AssignmentDto, AssignPatientDto, MonitoringNoteDto } from './dto/monitoring.dto';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';

@Controller('monitoring')
@UseGuards(JwtAuthGuard)
export class MonitoringController {
  constructor(
    private readonly monitoringService: MonitoringService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  @Post('assign')
  async assignPatient(@Request() req, @Body() data: AssignPatientDto) {
    await this.access.requireVerifiedDoctor(req.user.id);
    const assignment = await this.monitoringService.createAssignment(data.patientId, req.user.id);
    await this.audit.log(req.user.id, 'PATIENT_ASSIGNED', 'PatientAssignment', assignment.id);
    return assignment;
  }

  @Post('note')
  async addNote(@Request() req, @Body() data: MonitoringNoteDto) {
    await this.access.requireOwnAssignment(req.user.id, data.assignmentId);
    return this.monitoringService.addNote(data.assignmentId, data.content);
  }

  @Post('note/ai-draft')
  async getAiNoteDraft(@Request() req, @Body() data: AssignmentDto) {
    await this.access.requireOwnAssignment(req.user.id, data.assignmentId);
    return this.monitoringService.generateAiNoteDraft(data.assignmentId);
  }

  @Post('metric')
  async addMetric(@Request() req: any, @Body() data: AddMetricDto) {
    const patientUserId = data.patientId || req.user.id;
    await this.access.requirePatientAccess(req.user.id, { userId: patientUserId });
    return this.monitoringService.addHealthMetric(patientUserId, data.type, data.value);
  }

  @Get('metrics/:patientId')
  async getMetrics(@Request() req, @Param('patientId') patientId: string) {
    await this.access.requirePatientAccess(req.user.id, { userId: patientId });
    return this.monitoringService.getMetricsByPatient(patientId);
  }

  @Get('doctor/:doctorId')
  async getAssignments(@Request() req) {
    // Always the signed-in doctor's own list, whatever id the address holds.
    await this.access.requireVerifiedDoctor(req.user.id);
    return this.monitoringService.getAssignmentsByDoctor(req.user.id);
  }

  @Get('patient/:patientId')
  async getPatientAssignments(@Request() req, @Param('patientId') patientId: string) {
    await this.access.requirePatientAccess(req.user.id, { userId: patientId });
    return this.monitoringService.getAssignmentsByPatient(patientId);
  }

  @Get('insight')
  async getHealthInsight(@Request() req: any) {
    const userId = req.user?.userId || req.user?.id || req.user?.sub;
    return this.monitoringService.getHealthInsight(userId);
  }

  @Get('risk-flags/:patientId')
  async getRiskFlags(@Request() req, @Param('patientId') patientId: string) {
    await this.access.requirePatientAccess(req.user.id, { id: patientId });
    return this.monitoringService.getPatientRiskFlags(patientId);
  }

  @Get('follow-up')
  async getFollowUpQueue(@Request() req: any) {
    await this.access.requireVerifiedDoctor(req.user.id);
    const userId = req.user?.userId || req.user?.id || req.user?.sub;
    return this.monitoringService.getFollowUpQueue(userId);
  }

  @Get('patients')
  async getPatients(@Request() req, @Query('query') query?: string) {
    await this.access.requireVerifiedDoctor(req.user.id);
    if (typeof query !== 'string' || query.trim().length < 2) return [];
    return this.monitoringService.searchPatients(query);
  }

  @Post('resolve/:assignmentId')
  async resolveFollowUp(@Request() req, @Param('assignmentId') assignmentId: string) {
    await this.access.requireOwnAssignment(req.user.id, assignmentId);
    return this.monitoringService.resolveFollowUp(assignmentId);
  }
}
