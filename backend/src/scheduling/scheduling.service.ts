import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class SchedulingService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => TelemedicineGateway))
    private realtime: TelemedicineGateway,
    private notifications: NotificationsService,
    private audit: AuditService,
  ) {}

  async createSlot(doctorId: string, startTime: Date, endTime: Date) {
    return (this.prisma as any).availabilitySlot.create({
      data: {
        doctorId,
        startTime,
        endTime,
      },
    });
  }

  async getAvailableSlots(doctorId: string) {
    return (this.prisma as any).availabilitySlot.findMany({
      where: {
        doctorId,
        isBooked: false,
        startTime: {
          gt: new Date(),
        },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  async bookSlot(slotId: string, patientId: string, patientNotes?: string) {
    const slot = await this.prisma.availabilitySlot.findUnique({
      where: { id: slotId },
      include: { doctor: { select: { isVerified: true } } },
    });
    if (!slot) throw new NotFoundException('Slot not found.');
    this.requireVerified(slot.doctor);

    const booked = await this.prisma.$transaction(async (tx) => {
      // Only one of two patients booking at the same moment can win this.
      const claimed = await tx.availabilitySlot.updateMany({
        where: { id: slotId, isBooked: false },
        data: { isBooked: true },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('This time slot has just been booked.');
      }
      const consultation = await tx.consultation.create({
        data: {
          patientId,
          doctorId: slot.doctorId,
          status: 'SCHEDULED',
          scheduledFor: slot.startTime,
          patientNotes,
          availabilitySlotId: slotId,
        },
      });
      return tx.availabilitySlot.update({
        where: { id: slotId },
        data: { consultationId: consultation.id },
      });
    });

    // Both dashboards refresh on this
    this.emitConsultationUpdate(booked.consultationId!, 'slot-booked');
    return booked;
  }

  private requireVerified(doctor: { isVerified: boolean }) {
    if (!doctor.isVerified) {
      throw new BadRequestException(
        'This doctor is still being verified and cannot take bookings yet.',
      );
    }
  }

  async getDoctorSlots(doctorId: string) {
      return (this.prisma as any).availabilitySlot.findMany({
          where: { doctorId },
          include: { consultation: { include: { patient: true } } },
          orderBy: { startTime: 'asc' }
      });
  }

  async getPatientConsultations(patientId: string) {
    return (this.prisma as any).consultation.findMany({
      where: { 
        patientId,
        status: { in: ['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] }
      },
      include: {
        doctor: true,
        availabilitySlot: true,
        review: true
      },
      orderBy: { scheduledFor: 'asc' }
    });
  }

  async schedulePatientCall(patientId: string, doctorId: string, scheduledFor: Date, patientNotes?: string) {
    // Resolve doctorId: it could be a DoctorProfile.id or a User.id
    let resolvedDoctorId = doctorId;
    let doctorProfile = await this.prisma.doctorProfile.findUnique({ where: { id: doctorId } });
    if (!doctorProfile) {
      // Try looking up by userId
      doctorProfile = await this.prisma.doctorProfile.findUnique({ where: { userId: doctorId } });
      if (doctorProfile) {
        resolvedDoctorId = doctorProfile.id;
      }
    }

    if (!doctorProfile) throw new NotFoundException('Doctor not found.');
    this.requireVerified(doctorProfile);

    const consultation = await (this.prisma as any).consultation.create({
      data: {
        patientId,
        doctorId: resolvedDoctorId,
        status: 'SCHEDULED',
        scheduledFor,
        patientNotes,
        videoRoomId: randomUUID(), // Hard to guess: it is the key to the video room
      },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } },
      }
    });

    // Notify doctor of new appointment
    if (consultation.doctor?.user?.id) {
      await this.notifications.send(
        consultation.doctor.user.id,
        'New Appointment Scheduled',
        `A patient has scheduled a consultation for ${scheduledFor.toLocaleDateString()}.`,
        'CONSULTATION'
      );
    }

    this.emitConsultationUpdate(consultation.id, 'scheduled');

    return consultation;
  }

  async getDoctorConsultations(doctorId: string) {
    return (this.prisma as any).consultation.findMany({
      where: { 
        doctorId,
      },
      include: {
        patient: true,
        availabilitySlot: true
      },
      orderBy: { scheduledFor: 'asc' }
    });
  }

  async confirmAppointment(id: string) {
    const consultation = await (this.prisma as any).consultation.update({
      where: { id },
      data: { status: 'CONFIRMED' },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } },
      }
    });

    if (consultation.doctor?.userId) {
      await this.audit.log(consultation.doctor.userId, 'CONSULTATION_CONFIRMED', 'Consultation', id);
    }

    // Notify patient their appointment is confirmed
    if (consultation.patient?.user?.id) {
      await this.notifications.send(
        consultation.patient.user.id,
        'Appointment Confirmed',
        `Your appointment with Dr. ${consultation.doctor?.lastName || 'your doctor'} has been confirmed.`,
        'CONSULTATION'
      );
      this.realtime.emitToUser(consultation.patient.user.id, 'data-update', { type: 'CONSULTATION', consultationId: id, status: 'CONFIRMED' });
    }

    this.emitConsultationUpdate(id, 'confirmed');

    return consultation;
  }

  async cancelAppointment(id: string, userId: string, reason?: string) {
    // Optionally log the reason if there was a field, but we only have status
    const consultation = await (this.prisma as any).consultation.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } },
      }
    });
    
    // Also free up the slot if there is one
    if (consultation.availabilitySlotId) {
      await (this.prisma as any).availabilitySlot.update({
        where: { id: consultation.availabilitySlotId },
        data: { isBooked: false, consultationId: null }
      });
    }

    await this.audit.log(userId, 'CONSULTATION_CANCELLED', 'Consultation', id, { reason });

    // Notify both parties
    const cancelledBy = consultation.doctor?.userId === userId ? 'doctor' : 'patient';
    if (cancelledBy === 'doctor' && consultation.patient?.user?.id) {
      await this.notifications.send(
        consultation.patient.user.id,
        'Appointment Cancelled',
        `Your appointment has been cancelled by the doctor. ${reason || ''}`.trim(),
        'CONSULTATION'
      );
      this.realtime.emitToUser(consultation.patient.user.id, 'data-update', { type: 'CONSULTATION', consultationId: id, status: 'CANCELLED' });
    } else if (cancelledBy === 'patient' && consultation.doctor?.user?.id) {
      await this.notifications.send(
        consultation.doctor.user.id,
        'Appointment Cancelled',
        `A patient has cancelled their appointment. ${reason || ''}`.trim(),
        'CONSULTATION'
      );
      this.realtime.emitToUser(consultation.doctor.user.id, 'data-update', { type: 'CONSULTATION', consultationId: id, status: 'CANCELLED' });
    }

    this.emitConsultationUpdate(id, 'cancelled');

    return consultation;
  }

  async rescheduleAppointment(id: string, userId: string, scheduledFor: Date, slotId?: string) {
    const data: any = { status: 'SCHEDULED', scheduledFor };
    if (slotId) {
      await this.moveToSlot(id, slotId);
      data.availabilitySlotId = slotId;
    }
    const consultation = await (this.prisma as any).consultation.update({
      where: { id },
      data,
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } },
      }
    });

    await this.audit.log(userId, 'CONSULTATION_RESCHEDULED', 'Consultation', id, { scheduledFor });

    // Notify both parties about reschedule
    if (consultation.patient?.user?.id) {
      await this.notifications.send(
        consultation.patient.user.id,
        'Appointment Rescheduled',
        `Your appointment has been rescheduled to ${scheduledFor.toLocaleDateString()}.`,
        'CONSULTATION'
      );
      this.realtime.emitToUser(consultation.patient.user.id, 'data-update', { type: 'CONSULTATION', consultationId: id, status: 'RESCHEDULED' });
    }
    if (consultation.doctor?.user?.id) {
      this.realtime.emitToUser(consultation.doctor.user.id, 'data-update', { type: 'CONSULTATION', consultationId: id, status: 'RESCHEDULED' });
    }

    this.emitConsultationUpdate(id, 'rescheduled');

    return consultation;
  }

  /** Takes a free slot of the same doctor and releases the old one. */
  private async moveToSlot(consultationId: string, slotId: string) {
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.consultation.findUniqueOrThrow({
        where: { id: consultationId },
      });
      if (current.availabilitySlotId === slotId) return;
      if (current.availabilitySlotId) {
        await tx.availabilitySlot.update({
          where: { id: current.availabilitySlotId },
          data: { isBooked: false, consultationId: null },
        });
      }
      const claimed = await tx.availabilitySlot.updateMany({
        where: { id: slotId, doctorId: current.doctorId, isBooked: false },
        data: { isBooked: true, consultationId },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('This time slot is not available.');
      }
    });
  }

  private emitConsultationUpdate(consultationId: string, reason: string) {
    this.realtime.broadcast('consultation-updated', {
      type: 'CONSULTATION',
      consultationId,
      reason,
      updatedAt: new Date().toISOString(),
    });
  }

  async deleteSlot(doctorId: string, slotId: string) {
    const slot = await (this.prisma as any).availabilitySlot.findUnique({ where: { id: slotId } });
    if (!slot) throw new NotFoundException('Slot not found');
    if (slot.doctorId !== doctorId) throw new ForbiddenException('You do not own this slot');
    if (slot.isBooked) throw new ConflictException('Cannot delete a booked slot');
    return (this.prisma as any).availabilitySlot.delete({ where: { id: slotId } });
  }
}
