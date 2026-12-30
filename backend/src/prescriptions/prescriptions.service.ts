import { Injectable, Inject, forwardRef, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class PrescriptionsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => TelemedicineGateway))
    private realtime: TelemedicineGateway,
    private notifications: NotificationsService,
    private audit: AuditService,
  ) {}

  /**
   * Create a prescription. Supports two modes:
   * 1. Consultation-linked: consultationId is provided (standard telemedicine flow).
   * 2. Standalone: patientUserId is provided (monitoring/assignment context).
   */
  async create(
    consultationId: string | undefined,
    medications: any[],
    instructions?: string,
    pharmacyId?: string,
    patientUserId?: string,
    issuerUserId?: string,
  ) {
    if (consultationId) {
      // ── Standard consultation-linked prescription ──
      const prescription = await (this.prisma as any).prescription.create({
        data: { consultationId, medications, instructions, pharmacyId, isStandalone: false },
        include: {
          consultation: { include: { patient: { include: { user: true } }, doctor: true } },
          pharmacy: true,
        },
      });

      const patientUser = prescription.consultation?.patient?.user;
      const doctorName = prescription.consultation?.doctor
        ? `Dr. ${prescription.consultation.doctor.lastName}`
        : 'Your doctor';
      const doctorUserId = prescription.consultation?.doctor?.userId;

      if (doctorUserId) {
        await this.audit.log(doctorUserId, 'PRESCRIPTION_ISSUED', 'Prescription', prescription.id, {
          medications,
          instructions,
          patientId: prescription.consultation?.patientId,
        });
      }

      if (patientUser?.id) {
        await this.notifications.send(
          patientUser.id,
          'New Prescription',
          `${doctorName} has issued you a prescription with ${medications.length} medication(s).`,
          'CONSULTATION',
        );
        this.realtime.emitToUser(patientUser.id, 'data-update', {
          type: 'PRESCRIPTION',
          prescriptionId: prescription.id,
        });
      }

      if (pharmacyId && prescription.pharmacy?.userId) {
        await this.notifications.send(
          prescription.pharmacy.userId,
          'Incoming Prescription',
          `A new prescription with ${medications.length} medication(s) has been routed to your pharmacy.`,
          'ORDER',
        );
        this.realtime.emitToUser(prescription.pharmacy.userId, 'data-update', {
          type: 'PRESCRIPTION',
          prescriptionId: prescription.id,
          pharmacyId,
        });
      }

      return prescription;
    } else if (patientUserId) {
      // ── Standalone prescription from monitoring/assignment context ──
      const patientProfile = await this.prisma.patientProfile.findUnique({
        where: { userId: patientUserId },
        include: { user: true },
      });
      if (!patientProfile) throw new NotFoundException('Patient profile not found');

      const prescription = await (this.prisma as any).prescription.create({
        data: {
          consultationId: null,
          patientId: patientProfile.id,
          medications,
          instructions,
          pharmacyId,
          isStandalone: true,
        },
        include: { pharmacy: true },
      });
      if (issuerUserId) {
        await this.audit.log(issuerUserId, 'PRESCRIPTION_ISSUED', 'Prescription', prescription.id, {
          medications,
          instructions,
          patientId: patientProfile.id,
        });
      }

      await this.notifications.send(
        patientProfile.user.id,
        'New Prescription',
        `A doctor has issued you a prescription with ${medications.length} medication(s).`,
        'CONSULTATION',
      );
      this.realtime.emitToUser(patientProfile.user.id, 'data-update', {
        type: 'PRESCRIPTION',
        prescriptionId: prescription.id,
      });

      if (pharmacyId && prescription.pharmacy?.userId) {
        await this.notifications.send(
          prescription.pharmacy.userId,
          'Incoming Prescription',
          `A new prescription with ${medications.length} medication(s) has been routed to your pharmacy.`,
          'ORDER',
        );
      }

      return prescription;
    } else {
      throw new NotFoundException('Either consultationId or patientUserId must be provided');
    }
  }

  async getByPatient(patientId: string) {
    return (this.prisma as any).prescription.findMany({
      where: {
        OR: [
          { consultation: { patientId } },
          { patientId, isStandalone: true },
        ],
      },
      include: {
        consultation: { include: { doctor: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByConsultation(consultationId: string) {
    return (this.prisma as any).prescription.findUnique({ where: { consultationId } });
  }

  async getByPharmacy(pharmacyId: string) {
    return (this.prisma as any).prescription.findMany({
      where: { pharmacyId },
      include: { consultation: { include: { doctor: true, patient: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async dispensePrescription(id: string, forPharmacyId: string) {
    // Claimed in one step, so it can't be dispensed twice or by another store.
    const claimed = await this.prisma.prescription.updateMany({
      where: { id, pharmacyId: forPharmacyId, status: 'PENDING' },
      data: { status: 'DISPENSED' },
    });
    if (claimed.count !== 1) {
      throw new NotFoundException('No pending prescription found for your pharmacy.');
    }
    const prescription = await (this.prisma as any).prescription.findUnique({
      where: { id },
      include: {
        consultation: { include: { patient: { include: { user: true } } } },
      }
    });

    if (!prescription) throw new NotFoundException('Prescription not found');

    const patientId = prescription.patientId || prescription.consultation?.patientId;
    const pharmacyId = prescription.pharmacyId;

    if (patientId && pharmacyId) {
      const pharmacy = await this.prisma.pharmacyProfile.findUnique({
        where: { id: pharmacyId },
        include: { medicines: true }
      });

      if (pharmacy) {
        const rxMeds = (prescription.medications as any[]) || [];
        const orderItemsData: { medicineId: string; quantity: number; priceAtTime: number }[] = [];

        for (const rxMed of rxMeds) {
          const matchedMed = pharmacy.medicines.find(
            (m) => m.name.toLowerCase() === (rxMed.name || '').toLowerCase()
          );
          if (matchedMed && matchedMed.stock > 0) {
            orderItemsData.push({
              medicineId: matchedMed.id,
              quantity: 1,
              priceAtTime: matchedMed.price,
            });

            await this.prisma.medicine.update({
              where: { id: matchedMed.id },
              data: { stock: { decrement: 1 } }
            });
          }
        }

        if (orderItemsData.length > 0) {
          await this.prisma.order.create({
            data: {
              patientId,
              pharmacyId,
              status: 'ACCEPTED',
              items: {
                create: orderItemsData
              }
            }
          });
        }
      }
    }

    const updatedPrescription = await (this.prisma as any).prescription.update({
      where: { id },
      data: { status: 'DISPENSED' },
      include: {
        consultation: { include: { patient: { include: { user: true } } } },
        pharmacy: true,
      },
    });

    const pharmacyUserId = updatedPrescription.pharmacy?.userId;
    if (pharmacyUserId) {
      await this.audit.log(pharmacyUserId, 'PRESCRIPTION_DISPENSED', 'Prescription', id);
    }

    const patientUserId = updatedPrescription.consultation?.patient?.user?.id;
    if (patientUserId) {
      await this.notifications.send(
        patientUserId,
        'Prescription Dispensed',
        'Your prescription has been dispensed by the pharmacy. You can pick it up or expect delivery.',
        'ORDER',
      );
      this.realtime.emitToUser(patientUserId, 'data-update', {
        type: 'PRESCRIPTION',
        prescriptionId: id,
        status: 'DISPENSED',
      });
    }

    return updatedPrescription;
  }
}
