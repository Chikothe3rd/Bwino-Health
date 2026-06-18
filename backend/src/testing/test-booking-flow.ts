import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  // @ts-ignore
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  console.log('--- Bwino Health 4.0 Consultation Booking Test ---');

  try {
    // 1. Find or create a test doctor
    let doctor: any = await prisma.doctorProfile.findFirst();

    if (!doctor) {
        console.log('Creating test doctor...');
        const user = await prisma.user.create({
            data: {
                email: `test_dr_${Date.now()}@bwino.com`,
                password: 'password123',
                role: 'DOCTOR',
                doctorProfile: {
                    create: {
                        firstName: 'Test',
                        lastName: 'Doctor',
                        specialization: 'General Practitioner',
                        credentials: 'MBBS',
                    }
                }
            },
            include: { doctorProfile: true }
        });
        doctor = user.doctorProfile;
    }

    if (!doctor) throw new Error('Doctor profile could not be created');
    console.log(`✅ Doctor: Dr. ${doctor.firstName} ${doctor.lastName} (ID: ${doctor.id})`);

    // 2. Clear old slots for this doctor to have a clean test
    await (prisma as any).availabilitySlot.deleteMany({
        where: { doctorId: doctor.id }
    });

    // 3. Create a test slot
    const startTime = new Date();
    startTime.setHours(startTime.getHours() + 2); // 2 hours from now
    const endTime = new Date(startTime);
    endTime.setMinutes(endTime.getMinutes() + 30);

    const slot = await (prisma as any).availabilitySlot.create({
        data: {
            doctorId: doctor.id,
            startTime,
            endTime,
            isBooked: false
        }
    });

    console.log(`✅ Created Availability Slot: ${slot.startTime.toLocaleString()} (ID: ${slot.id})`);

    // 4. Test "getAvailableSlots" logic
    const availableSlots = await (prisma as any).availabilitySlot.findMany({
        where: {
            doctorId: doctor.id,
            isBooked: false,
            startTime: { gt: new Date() }
        }
    });

    if (availableSlots.length > 0) {
        console.log(`✅ Verified: Available slots found (${availableSlots.length}).`);
    } else {
        throw new Error('No available slots found after creation');
    }

    // 5. Simulate Booking
    // Find a test patient
    let patient: any = await prisma.patientProfile.findFirst();

    if (!patient) {
        console.log('Creating test patient...');
        const user = await prisma.user.create({
            data: {
                email: `test_pat_${Date.now()}@bwino.com`,
                password: 'password123',
                role: 'PATIENT',
                patientProfile: {
                    create: {
                        firstName: 'Test',
                        lastName: 'Patient'
                    }
                }
            },
            include: { patientProfile: true }
        });
        patient = user.patientProfile;
    }

    if (!patient) throw new Error('Patient profile could not be created');
    console.log(`✅ Patient: ${patient.firstName} ${patient.lastName} (ID: ${patient.id})`);

    // Create consultation and link to slot
    const consultation = await prisma.consultation.create({
        data: {
            patientId: patient.id,
            doctorId: doctor.id,
            status: 'SCHEDULED',
            scheduledFor: slot.startTime,
            availabilitySlotId: slot.id
        }
    });

    await (prisma as any).availabilitySlot.update({
        where: { id: slot.id },
        data: { isBooked: true, consultationId: consultation.id }
    });

    console.log(`✅ Booking Successful: Consultation ${consultation.id} created and slot ${slot.id} marked as booked.`);

  } catch (err: any) {
    console.error('❌ Booking Test Failed:', err.message);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
