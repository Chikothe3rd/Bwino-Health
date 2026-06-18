const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testDelete() {
  try {
    const user = await prisma.user.findUnique({
      where: { email: 'test@bwino.com' }
    });

    if (!user) {
      console.log('User not found');
      return;
    }

    console.log('Deleting user:', user.id);
    await prisma.user.delete({
      where: { id: user.id }
    });
    console.log('SUCCESS: User deleted (cascade should have worked)');
  } catch (err) {
    console.log('FAILED:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

testDelete();
