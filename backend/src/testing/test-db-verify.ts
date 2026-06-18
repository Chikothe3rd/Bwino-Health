import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  console.log('--- Bwino Health 4.0 Database Verification ---');

  try {
    // 1. Check Health Content (Offline Sync)
    const contentCount = await prisma.healthContent.count();
    console.log(`✅ HealthContent: ${contentCount} items found.`);

    // 2. Check Journeys & Milestones
    const journeyCount = await (prisma as any).healthJourney.count();
    const milestoneCount = await (prisma as any).journeyMilestone.count();
    console.log(`✅ HealthJourneys: ${journeyCount} journeys, ${milestoneCount} milestones.`);

    // 3. User & Profiles
    const userCount = await prisma.user.count();
    const patientCount = await prisma.patientProfile.count();
    const doctorCount = await prisma.doctorProfile.count();
    console.log(`✅ Total Users: ${userCount} (Patients: ${patientCount}, Doctors: ${doctorCount}).`);

    // 4. Pharmacy Sync Metadata
    const pharmacyWithSync = await (prisma as any).pharmacyProfile.findFirst({
        where: { lastSyncAt: { not: null } }
    });
    console.log(`✅ Pharmacy Sync: ${pharmacyWithSync ? 'Active sync detected' : 'No sync recorded yet'}.`);

  } catch (err) {
    console.error('❌ Database Verification Failed:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
