import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService
  ) {}

  async findOne(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        patientProfile: true,
        doctorProfile: true,
        pharmacyProfile: true,
      }
    });
  }

  async findDoctor(id: string) {
    // Search the doctor ID in DoctorProfile
    const doc = await this.prisma.doctorProfile.findUnique({
      where: { id },
      omit: { whatsappNumber: true },
      include: { user: { select: { email: true } } }
    });
    return doc;
  }

  async getDoctors(specialization?: string, userId?: string) {
    const doctors = await (this.prisma as any).doctorProfile.findMany({
      where: specialization
        ? { specialization: { contains: specialization, mode: 'insensitive' } }
        : undefined,
      select: {
        id: true,
        userId: true,
        firstName: true,
        lastName: true,
        specialization: true,
        credentials: true,
        isVerified: true,
        rating: true,
        reviewCount: true,
        profilePicture: true,
        location: true,
        consultationHours: true,
        whatsappNumber: true,
        user: { select: { email: true, language: true, phoneNumber: true } },
      },
      orderBy: { rating: 'desc' },
    });

    if (!userId) return doctors;

    // Fast check if request user is a doctor themselves
    const isDoctor = await this.prisma.doctorProfile.findUnique({ where: { userId } });
    if (isDoctor) return doctors; // Doctors can see other doctors' numbers

    const consultations = await this.prisma.consultation.findMany({
      where: { patient: { userId } },
      select: { doctorId: true }
    });

    const assignments = await this.prisma.patientAssignment.findMany({
      where: { patient: { userId } },
      select: { doctorId: true }
    });

    const bookedSlots = await this.prisma.availabilitySlot.findMany({
      where: { consultation: { patient: { userId } } },
      select: { doctorId: true }
    });

    const consultedIds = new Set([
      ...consultations.map(c => c.doctorId),
      ...assignments.map(a => a.doctorId),
      ...bookedSlots.map(s => s.doctorId),
    ]);

    return doctors.map(doc => ({
      ...doc,
      whatsappNumber: consultedIds.has(doc.id) ? doc.whatsappNumber : null
    }));
  }

  async updatePatientProfile(userId: string, data: any) {
    const { firstName, lastName, location, profilePicture } = data;
    
    return this.prisma.patientProfile.update({
      where: { userId },
      data: {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(location !== undefined && { location }),
        ...(profilePicture !== undefined && { profilePicture }),
      }
    });
  }

  async updateDoctorProfile(userId: string, data: any) {
    const { 
      firstName, lastName, specialization, credentials, 
      university, experience, location, profilePicture, 
      whatsappNumber, consultationHours
    } = data;

    // Get current profile to check changes
    const current = await (this.prisma as any).doctorProfile.findUnique({ where: { userId } });

    const updated = await (this.prisma as any).doctorProfile.update({
      where: { userId },
      data: {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(specialization && { specialization }),
        ...(credentials && { credentials }),
        ...(university !== undefined && { university }),
        ...(experience !== undefined && { experience }),
        ...(location !== undefined && { location }),
        ...(consultationHours !== undefined && { consultationHours }),
        ...(profilePicture !== undefined && { profilePicture }),
        ...(whatsappNumber !== undefined && { whatsappNumber }),
      }
    });

    // 1. General update notification
    await this.notifications.send(
      userId,
      'Profile Updated',
      'Your professional profile has been successfully updated.',
      'SYSTEM'
    );

    // 2. Specific WhatsApp notification
    if (whatsappNumber && !current?.whatsappNumber) {
      await this.notifications.send(
        userId,
        'WhatsApp Configured',
        'Your WhatsApp fallback is now active. Patients can reach you if video connectivity is unstable.',
        'SUCCESS'
      );
    }

    return updated;
  }


  async updateLanguage(id: string, language: any) {
    return this.prisma.user.update({
      where: { id },
      data: { language },
    });
  }
}
