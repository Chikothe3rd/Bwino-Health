const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testCycle() {
  const testEmail = 'cycle-test@bwino.com';
  try {
    console.log('--- 1. REGISTERING ---');
    const regRes = await fetch('http://127.0.0.1:3000/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Cycle', lastName: 'Test',
        email: testEmail, password: 'password123', role: 'PATIENT'
      })
    });
    const regData = await regRes.json();
    if (!regRes.ok) throw new Error('Reg Failed: ' + JSON.stringify(regData));
    console.log('SUCCESS: Registered User ID:', regData.user.id);
    const userId = regData.user.id;

    console.log('\n--- 2. VERIFYING PROFILE CREATED ---');
    const profile = await prisma.patientProfile.findUnique({ where: { userId } });
    if (profile) {
      console.log('SUCCESS: Patient Profile found');
    } else {
      throw new Error('FAILED: Patient Profile NOT found');
    }

    console.log('\n--- 3. DELETING USER (OFFBOARDING) ---');
    await prisma.user.delete({ where: { id: userId } });
    console.log('SUCCESS: User deleted from DB');

    console.log('\n--- 4. VERIFYING CASCADE DELETION ---');
    const profileAfter = await prisma.patientProfile.findUnique({ where: { userId } });
    if (!profileAfter) {
      console.log('SUCCESS: Patient Profile was deleted by CASCADE');
    } else {
      throw new Error('FAILED: Patient Profile STILL EXISTS (Cascade failed)');
    }

    console.log('\nFULL CYCLE SUCCESS');
  } catch (err) {
    console.error('CYCLE FAILED:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

testCycle();
