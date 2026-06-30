const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// @ts-ignore
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('--- Verifying Users in PostgreSQL Database ---');
  const users = await prisma.user.findMany({
    include: {
      patientProfile: true,
      doctorProfile: true,
      pharmacyProfile: true
    }
  });

  console.log(`Total users found: ${users.length}\n`);
  users.forEach(u => {
    console.log(`User ID: ${u.id}`);
    console.log(`Email:   ${u.email}`);
    console.log(`Role:    ${u.role}`);
    console.log(`Status:  ${u.status}`);
    if (u.patientProfile) {
      console.log(`Profile: Patient (${u.patientProfile.firstName} ${u.patientProfile.lastName})`);
    } else if (u.doctorProfile) {
      console.log(`Profile: Doctor (${u.doctorProfile.firstName} ${u.doctorProfile.lastName}) - ${u.doctorProfile.specialization}`);
    } else if (u.pharmacyProfile) {
      console.log(`Profile: Pharmacy (${u.pharmacyProfile.name}) - ${u.pharmacyProfile.address}`);
    }
    console.log('----------------------------------------------');
  });
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
