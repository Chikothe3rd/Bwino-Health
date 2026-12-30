import { Controller, Get, Post, Body, Param, UseGuards, Request, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AccessService } from '../access/access.service';
import { ReviewDto, SaveNotesDto } from './dto/consultation.dto';
import { BookConsultationDto } from './dto/book-consultation.dto';

@Controller('consultations')
export class ConsultationsController {
  constructor(
    private prisma: PrismaService,
    private access: AccessService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('book')
  async book(@Request() req, @Body() body: BookConsultationDto) {
    // 1. Get the patient profile for this user
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId: req.user.id }
    });
    
    if (!patientProfile) {
      throw new BadRequestException('Patient profile not found for this user.');
    }

    // 2. Subscription check removed (Financial ecosystem removal)
    const doctor = await this.prisma.doctorProfile.findUnique({
      where: { id: body.doctorId },
    });

    if (!doctor) {
      return { success: false, message: 'Doctor not found.' };
    }
    if (!doctor.isVerified) {
      throw new BadRequestException(
        'This doctor is still being verified and cannot take bookings yet.',
      );
    }

    // 3. Double-Booking Guard
    const scheduledTime = new Date(body.scheduledFor);
    const existingConsultation = await this.prisma.consultation.findFirst({
      where: {
        doctorId: body.doctorId,
        scheduledFor: scheduledTime,
        status: { notIn: ['CANCELLED', 'REJECTED'] }
      }
    });

    if (existingConsultation) {
      throw new ConflictException('This time slot is already booked for this doctor.');
    }

    // 4. Create PENDING consultation with correct patientId
    const consultation = await this.prisma.consultation.create({
      data: {
        patientId: patientProfile.id,
        doctorId: body.doctorId,
        status: 'ACCEPTED',
        scheduledFor: scheduledTime,
      },
    });

    return { success: true, consultation };
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getConsultation(@Request() req, @Param('id') id: string) {
    const own = await this.access.requireOwnConsultation(req.user.id, id);
    return this.prisma.consultation.findUnique({
      where: { id: own.id },
      include: {
        messages: { orderBy: { timestamp: 'asc' } },
        doctor: true,
        patient: true,
        medicalNotes: true,
        prescription: true,
      },
    });
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/notes')
  async saveNotes(@Request() req, @Param('id') id: string, @Body() body: SaveNotesDto) {
    const consultation = await this.access.requireDoctorConsultation(req.user.id, id);

    const note = await this.prisma.medicalNote.upsert({
      where: { consultationId: consultation.id },
      update: { content: body.content },
      create: { consultationId: consultation.id, content: body.content },
    });

    // Sync note to active PatientAssignment monitoring note if it exists
    const assignment = await this.prisma.patientAssignment.findFirst({
      where: {
        patientId: consultation.patientId,
        doctorId: consultation.doctorId,
        status: 'ACTIVE',
      }
    });

    if (assignment) {
      await this.prisma.monitoringNote.create({
        data: {
          assignmentId: assignment.id,
          content: body.content,
        }
      });
      console.log(`Synced consultation note to PatientAssignment ${assignment.id}`);
    }

    return note;
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/review')
  async addConsultationReview(
    @Request() req,
    @Param('id') consultationId: string,
    @Body() body: ReviewDto
  ) {
    const userId = req.user.id || req.user.sub || req.user.userId;
    const patientProfile = await this.prisma.patientProfile.findUnique({
      where: { userId }
    });
    
    if (!patientProfile) {
      throw new BadRequestException('Patient profile not found.');
    }

    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId }
    });

    if (!consultation) {
      throw new BadRequestException('Consultation not found.');
    }

    if (consultation.patientId !== patientProfile.id) {
      throw new BadRequestException('You are not authorized to review this consultation.');
    }

    // Create Review
    const review = await this.prisma.review.create({
      data: {
        doctorId: consultation.doctorId,
        patientId: patientProfile.id,
        consultationId: consultation.id,
        rating: body.rating,
        comment: body.comment
      }
    });

    // Update Doctor Profile aggregated rating
    const reviews = await this.prisma.review.findMany({
      where: { doctorId: consultation.doctorId }
    });
    
    const avgRating = reviews.reduce((acc, curr) => acc + curr.rating, 0) / reviews.length;

    await this.prisma.doctorProfile.update({
      where: { id: consultation.doctorId },
      data: {
        rating: avgRating,
        reviewCount: reviews.length
      }
    });

    return review;
  }
}
