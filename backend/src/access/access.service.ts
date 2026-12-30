import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** How long a scanned health passport lets a doctor open the attached files. */
export const PASSPORT_ACCESS_MINUTES = 30;

/**
 * Every rule about who may see or change patient data lives here.
 * A patient sees their own data. A doctor needs an administrator's
 * verification and a care relationship with that patient.
 */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  async requirePatient(userId: string) {
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId },
    });
    if (!patient) throw new ForbiddenException('Only patients can do this.');
    return patient;
  }

  async requireDoctor(userId: string) {
    const doctor = await this.prisma.doctorProfile.findUnique({
      where: { userId },
    });
    if (!doctor) throw new ForbiddenException('Only doctors can do this.');
    return doctor;
  }

  async requireVerifiedDoctor(userId: string) {
    const doctor = await this.requireDoctor(userId);
    if (!doctor.isVerified) {
      throw new ForbiddenException(
        'Your doctor account is waiting for verification by an administrator.',
      );
    }
    return doctor;
  }

  async requirePharmacy(userId: string) {
    const pharmacy = await this.prisma.pharmacyProfile.findUnique({
      where: { userId },
    });
    if (!pharmacy) throw new ForbiddenException('Only pharmacies can do this.');
    return pharmacy;
  }

  /** `patient` is matched by profile id or by user id. */
  async requirePatientAccess(
    userId: string,
    patient: { id: string } | { userId: string },
  ) {
    const profile = await this.prisma.patientProfile.findUnique({
      where: patient,
    });
    if (profile?.userId === userId) return profile;

    const doctor = await this.requireVerifiedDoctor(userId);
    if (!profile || !(await this.isTreating(doctor.id, profile.id))) {
      throw new ForbiddenException('This patient is not under your care.');
    }
    return profile;
  }

  async isTreating(doctorId: string, patientId: string) {
    const [assignment, consultation] = await Promise.all([
      this.prisma.patientAssignment.findFirst({
        where: { doctorId, patientId },
        select: { id: true },
      }),
      this.prisma.consultation.findFirst({
        where: {
          doctorId,
          patientId,
          status: { notIn: ['CANCELLED', 'REJECTED'] },
        },
        select: { id: true },
      }),
    ]);
    return Boolean(assignment || consultation);
  }

  /** True shortly after the patient showed this doctor their passport code. */
  async hasRecentPassportScan(viewerId: string, patientUserId: string) {
    const since = new Date(Date.now() - PASSPORT_ACCESS_MINUTES * 60_000);
    const scan = await this.prisma.passportScan.findFirst({
      where: { viewerId, userId: patientUserId, scannedAt: { gte: since } },
      select: { id: true },
    });
    return Boolean(scan);
  }

  /** Finds a consultation by id or video room, if the user takes part in it. */
  async findOwnConsultation(userId: string, idOrRoom: string) {
    return this.prisma.consultation.findFirst({
      where: {
        AND: [
          { OR: [{ id: idOrRoom }, { videoRoomId: idOrRoom }] },
          { OR: [{ patient: { userId } }, { doctor: { userId } }] },
        ],
      },
      include: {
        patient: { select: { userId: true } },
        doctor: { select: { userId: true } },
      },
    });
  }

  async requireOwnConsultation(userId: string, idOrRoom: string) {
    const consultation = await this.findOwnConsultation(userId, idOrRoom);
    if (!consultation) throw new NotFoundException('Consultation not found.');
    return consultation;
  }

  async requireDoctorConsultation(userId: string, idOrRoom: string) {
    await this.requireVerifiedDoctor(userId);
    const consultation = await this.requireOwnConsultation(userId, idOrRoom);
    if (consultation.doctor.userId !== userId) {
      throw new ForbiddenException('Only the treating doctor can do this.');
    }
    return consultation;
  }

  async requireOwnAssignment(userId: string, assignmentId: string) {
    const doctor = await this.requireVerifiedDoctor(userId);
    const assignment = await this.prisma.patientAssignment.findFirst({
      where: { id: assignmentId, doctorId: doctor.id },
    });
    if (!assignment) throw new NotFoundException('Assignment not found.');
    return assignment;
  }
}
