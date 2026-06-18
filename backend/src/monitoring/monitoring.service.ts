import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';

@Injectable()
export class MonitoringService {
  constructor(
    private prisma: PrismaService, 
    private aiService: AiService,
    @Inject(forwardRef(() => TelemedicineGateway))
    private telemedicineGateway: TelemedicineGateway,
  ) {}

  async createAssignment(patientUserId: string, doctorUserId: string) {
    // 1. Resolve Profile IDs from User IDs
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId: patientUserId }
    });
    const doctorProfile = await this.prisma.doctorProfile.findUnique({
      where: { userId: doctorUserId }
    });

    if (!patientProfile || !doctorProfile) {
      throw new Error(`Profile not found for patient ${patientUserId} or doctor ${doctorUserId}`);
    }

    // 2. Find or Create Assignment (Idempotency)
    const existing = await this.prisma.patientAssignment.findFirst({
      where: {
        patientId: patientProfile.id,
        doctorId: doctorProfile.id,
        status: 'ACTIVE'
      }
    });

    if (existing) return existing;

    return this.prisma.patientAssignment.create({
      data: {
        patientId: patientProfile.id,
        doctorId: doctorProfile.id,
        status: 'ACTIVE',
      },
    });
  }

  async addNote(assignmentId: string, content: string) {
    return this.prisma.monitoringNote.create({
      data: {
        assignmentId,
        content,
      },
    });
  }

  async addHealthMetric(patientUserId: string, type: string, value: string) {
    console.log(`DEBUG [addMetric]: Logging ${type}=${value} for ${patientUserId}`);
    const profile = await this.prisma.patientProfile.findUnique({
      where: { userId: patientUserId }
    });
    if (!profile) {
      console.log(`DEBUG [addMetric]: Profile NOT FOUND for ${patientUserId}`);
      throw new Error('Patient profile not found');
    }

    const metric = await this.prisma.healthMetric.create({
      data: {
        patientId: profile.id,
        type,
        value,
      },
    });

    // Notify assigned doctors in real-time
    const assignments = await this.prisma.patientAssignment.findMany({
      where: { patientId: profile.id, status: 'ACTIVE' },
      include: { doctor: { include: { user: true } } }
    });

    if (assignments.length > 0) {
      for (const asgn of assignments) {
        if (asgn.doctor?.user?.id) {
          this.telemedicineGateway.notifyDoctorOfMetricUpdate(asgn.doctor.user.id, {
            patientName: `${profile.firstName} ${profile.lastName}`,
            type,
          });
        }
      }
    } else {
      // Demo/Fallback: Broadcast to all online doctors if unassigned
      this.telemedicineGateway.broadcastToDoctors('patient-update', {
        patientName: `${profile.firstName} ${profile.lastName}`,
        type,
      });
    }

    return metric;
  }

  async getMetricsByPatient(patientUserId: string) {
    const profile = await this.prisma.patientProfile.findUnique({
      where: { userId: patientUserId }
    });
    console.log('DEBUG [getMetrics]: Profile lookup for', patientUserId, profile ? 'FOUND' : 'NOT FOUND');
    if (!profile) return [];

    return this.prisma.healthMetric.findMany({
      where: { patientId: profile.id },
      orderBy: { measuredAt: 'desc' },
      take: 20,
    });
  }

  async getAssignmentsByDoctor(doctorUserId: string) {
    const profile = await this.prisma.doctorProfile.findUnique({
      where: { userId: doctorUserId }
    });
    if (!profile) return [];

    return this.prisma.patientAssignment.findMany({
      where: { doctorId: profile.id },
      include: {
        patient: { include: { metrics: { orderBy: { measuredAt: 'desc' }, take: 5 } } },
        notes: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getAssignmentsByPatient(patientUserId: string) {
    const profile = await this.prisma.patientProfile.findUnique({
      where: { userId: patientUserId }
    });
    if (!profile) return [];

    return this.prisma.patientAssignment.findMany({
      where: { patientId: profile.id },
      include: {
        doctor: true,
        notes: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async generateAiNoteDraft(assignmentId: string) {
    const assignment = await this.prisma.patientAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        patient: { include: { metrics: { orderBy: { measuredAt: 'desc' }, take: 5 } } },
        notes: { orderBy: { createdAt: 'desc' }, take: 3 }
      }
    });

    if (!assignment) throw new Error('Assignment not found');

    const metricsStr = assignment.patient.metrics.map(m => `- ${m.type}: ${m.value} (${m.measuredAt.toLocaleDateString()})`).join('\n') || 'No recent metrics.';
    const notesStr = assignment.notes.map(n => `- ${n.content} (${n.createdAt.toLocaleDateString()})`).join('\n') || 'No previous notes.';
    
    const prompt = `You are an expert clinical AI assistant. Based on the patient's recent health metrics and past clinical notes below, draft a professional SOAP (Subjective, Objective, Assessment, Plan) note for the doctor's current consultation. Provide ONLY the draft note content without any conversational filler.

Recent Metrics:
${metricsStr}

Past Notes:
${notesStr}`;

    const { response } = await this.aiService.generateResponse(prompt, 'ENGLISH', [], assignment.doctorId);
    return { draft: response };
  }

  async getHealthInsight(patientUserId: string) {
    const metrics = await this.getMetricsByPatient(patientUserId);
    if (metrics.length === 0) return { insight: "Start logging your vitals to receive personalized AI health insights." };

    const metricsStr = metrics.map(m => `- ${m.type}: ${m.value} (${m.measuredAt.toLocaleDateString()})`).join('\n');
    
    const prompt = `You are an expert clinical educator for Zambian patients. Analyze the following health metrics and provide a 2-sentence empathetic insight. 
    1. Acknowledge the trend or a specific value.
    2. Give one piece of actionable, friendly advice. 
    Do NOT diagnose. Use warm, encouraging language.
    
    Metrics:
    ${metricsStr}`;

    const { response } = await this.aiService.generateResponse(prompt, 'ENGLISH');
    return { insight: response };
  }

  async getPatientRiskFlags(patientId: string) {
    const metrics = await this.prisma.healthMetric.findMany({
      where: { patientId },
      orderBy: { measuredAt: 'desc' },
      take: 10,
    });

    const flags: string[] = [];
    let riskLevel: 'NORMAL' | 'WARNING' | 'CRITICAL' = 'NORMAL';

    for (const m of metrics) {
      const typeLower = m.type.toLowerCase();
      const valStr = m.value.trim();

      if (typeLower.includes('bp') || typeLower.includes('blood pressure') || typeLower.includes('pressure')) {
        const parts = valStr.split('/');
        if (parts.length === 2) {
          const sys = parseInt(parts[0]);
          const dia = parseInt(parts[1]);
          if (!isNaN(sys) && !isNaN(dia)) {
            if (sys >= 160 || dia >= 100 || sys <= 80) {
              flags.push(`Critical Blood Pressure: ${valStr}`);
              riskLevel = 'CRITICAL';
            } else if (sys >= 140 || dia >= 90) {
              flags.push(`High Blood Pressure: ${valStr}`);
              if (riskLevel !== 'CRITICAL') riskLevel = 'WARNING';
            } else if (sys < 90 || dia < 60) {
              flags.push(`Low Blood Pressure: ${valStr}`);
              if (riskLevel !== 'CRITICAL') riskLevel = 'WARNING';
            }
          }
        }
      } else if (typeLower.includes('temp') || typeLower.includes('temperature')) {
        const val = parseFloat(valStr);
        if (!isNaN(val)) {
          if (val >= 39.0 || val <= 35.0) {
            flags.push(`Critical Temperature: ${val}°C`);
            riskLevel = 'CRITICAL';
          } else if (val >= 38.0 || val < 36.0) {
            flags.push(`Abnormal Temperature: ${val}°C`);
            if (riskLevel !== 'CRITICAL') riskLevel = 'WARNING';
          }
        }
      } else if (typeLower.includes('hr') || typeLower.includes('heart rate') || typeLower.includes('pulse')) {
        const val = parseFloat(valStr);
        if (!isNaN(val)) {
          if (val >= 120 || val <= 45) {
            flags.push(`Critical Heart Rate: ${val} bpm`);
            riskLevel = 'CRITICAL';
          } else if (val >= 100 || val <= 50) {
            flags.push(`Abnormal Heart Rate: ${val} bpm`);
            if (riskLevel !== 'CRITICAL') riskLevel = 'WARNING';
          }
        }
      } else if (typeLower.includes('glucose') || typeLower.includes('sugar') || typeLower.includes('blood sugar')) {
        const val = parseFloat(valStr);
        if (!isNaN(val)) {
          if (val >= 15.0 || val <= 3.0) {
            flags.push(`Critical Blood Sugar: ${val} mmol/L`);
            riskLevel = 'CRITICAL';
          } else if (val >= 10.0 || val <= 4.0) {
            flags.push(`Abnormal Blood Sugar: ${val} mmol/L`);
            if (riskLevel !== 'CRITICAL') riskLevel = 'WARNING';
          }
        }
      }
    }

    return { riskLevel, flags };
  }

  async getFollowUpQueue(doctorUserId: string) {
    const doctorProfile = await this.prisma.doctorProfile.findUnique({
      where: { userId: doctorUserId }
    });
    if (!doctorProfile) return [];

    const assignments = await this.prisma.patientAssignment.findMany({
      where: { doctorId: doctorProfile.id, status: 'ACTIVE' },
      include: {
        patient: {
          include: {
            user: true,
            metrics: { orderBy: { measuredAt: 'desc' }, take: 1 },
            consultations: {
              where: { doctorId: doctorProfile.id },
              orderBy: { scheduledFor: 'desc' },
              take: 1
            }
          }
        },
        notes: { orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });

    const queue: any[] = [];
    const now = new Date();

    for (const asgn of assignments) {
      const lastNote = asgn.notes[0];
      const lastMetric = asgn.patient.metrics[0];
      const lastConsultation = asgn.patient.consultations[0];

      const daysSinceNote = lastNote ? (now.getTime() - new Date(lastNote.createdAt).getTime()) / (1000 * 60 * 60 * 24) : 999;
      const daysSinceMetric = lastMetric ? (now.getTime() - new Date(lastMetric.measuredAt).getTime()) / (1000 * 60 * 60 * 24) : 999;
      const daysSinceConsultation = lastConsultation ? (now.getTime() - new Date(lastConsultation.scheduledFor).getTime()) / (1000 * 60 * 60 * 24) : 999;

      const riskData = await this.getPatientRiskFlags(asgn.patientId);

      let urgencyScore = 0;
      if (riskData.riskLevel === 'CRITICAL') urgencyScore += 50;
      else if (riskData.riskLevel === 'WARNING') urgencyScore += 20;

      if (daysSinceMetric > 7) urgencyScore += 15;
      if (daysSinceConsultation > 14) urgencyScore += 15;
      if (daysSinceNote > 10) urgencyScore += 10;

      let reason = 'Routine check';
      if (riskData.riskLevel === 'CRITICAL') {
        reason = `Critical values detected: ${riskData.flags.join(', ')}`;
      } else if (riskData.riskLevel === 'WARNING') {
        reason = `Warning values detected: ${riskData.flags.join(', ')}`;
      } else if (daysSinceMetric > 7) {
        reason = 'Vitals tracking is stale';
      } else if (daysSinceNote > 10) {
        reason = 'Clinical review overdue';
      }

      queue.push({
        assignmentId: asgn.id,
        patientId: asgn.patientId,
        patientName: `${asgn.patient.firstName} ${asgn.patient.lastName}`,
        patientUserId: asgn.patient.userId,
        urgencyScore,
        riskLevel: riskData.riskLevel,
        flags: riskData.flags,
        lastNoteDate: lastNote ? lastNote.createdAt : null,
        lastMetricDate: lastMetric ? lastMetric.measuredAt : null,
        lastConsultationDate: lastConsultation ? lastConsultation.scheduledFor : null,
        reason
      });
    }

    queue.sort((a, b) => b.urgencyScore - a.urgencyScore);
    return queue;
  }

  async searchPatients(query?: string) {
    return this.prisma.patientProfile.findMany({
      where: query ? {
        OR: [
          { firstName: { contains: query, mode: 'insensitive' } },
          { lastName: { contains: query, mode: 'insensitive' } },
          { userId: { contains: query, mode: 'insensitive' } },
        ]
      } : undefined,
      select: {
        id: true,
        userId: true,
        firstName: true,
        lastName: true,
        gender: true,
        ageGroup: true,
        location: true,
      },
      take: 20
    });
  }

  async resolveFollowUp(assignmentId: string) {
    return this.prisma.patientAssignment.update({
      where: { id: assignmentId },
      data: { status: 'RESOLVED' },
    });
  }
}
