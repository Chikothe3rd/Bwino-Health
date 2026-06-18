const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  try {
    const count = await prisma.healthContent.count();
    console.log('--- DB Content CHECK ---');
    console.log('HealthContent count:', count);
    if (count > 0) {
      const titles = await prisma.healthContent.findMany({ select: { title: true }, take: 5 });
      console.log('Recent titles:', titles.map(t => t.title).join(', '));
    }
  } catch (e) {
    console.error('Check FAILED:', e.message);
  } finally {
    await prisma.$disconnect();
  }
}
run();
