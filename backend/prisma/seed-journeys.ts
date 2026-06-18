import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// @ts-ignore
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('--- Seeding Health Journeys ---');

  const journeys = [
    {
      name: 'Maternal Health (Pregnancy)',
      category: 'MATERNAL',
      description: 'A comprehensive guide for expected mothers from Week 1 to Week 40.',
      milestones: [
        { title: 'First Trimester (Week 1-12)', content: 'Focus on folic acid, prenatal vitamins, and managing morning sickness.', weekOffset: 4, recommendedAction: 'Schedule your first prenatal checkup.' },
        { title: 'Second Trimester (Week 13-26)', content: 'Monitoring baby movement and anatomy scan.', weekOffset: 18, recommendedAction: 'Monitor iron levels and glucose.' },
        { title: 'Third Trimester (Week 27-40)', content: 'Preparing for birth and monitoring kicks.', weekOffset: 32, recommendedAction: 'Draft your birth plan and pack your hospital bag.' },
      ]
    },
    {
      name: 'Infant Nutrition',
      category: 'NUTRITION',
      description: 'Optimal feeding and growth monitoring for infants (0-2 years).',
      milestones: [
        { title: 'Exclusive Breastfeeding (0-6 months)', content: 'Only breast milk is recommended for the first 6 months.', weekOffset: 0, recommendedAction: 'Track feeding frequency and baby weight.' },
        { title: 'Complementary Feeding (6-12 months)', content: 'Introducing soft solids while continuing breastfeeding.', weekOffset: 24, recommendedAction: 'Introduce vitamin A rich foods.' },
      ]
    }
  ];

  for (const j of journeys) {
    await prisma.healthJourney.create({
      data: {
        name: j.name,
        category: j.category,
        description: j.description,
        milestones: {
          create: j.milestones
        }
      }
    });
    console.log(`Seeded Journey: ${j.name}`);
  }

  console.log('--- Seeding Completed Successfully ---');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
