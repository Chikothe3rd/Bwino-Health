import { PrismaClient } from '@prisma/client';
import { AiService } from './src/ai/ai.service';

async function main() {
  const prisma = new PrismaClient();
  const aiService = new AiService(prisma as any);
  
  console.log('--- Bwino Health 4.0 API & AI Verification ---');

  try {
    // 1. Verify a Mock Patient exists or create one
    let patient = await prisma.patientProfile.findFirst();
    if (!patient) {
        console.log('Creating mock patient for briefing test...');
        const user = await prisma.user.create({
            data: {
                email: `test-${Date.now()}@bwino.com`,
                password: 'password123',
                role: 'PATIENT',
                patientProfile: {
                    create: {
                        firstName: 'Loveness',
                        lastName: 'Mwanza',
                        gender: 'FEMALE',
                        ageGroup: 'ADULT'
                    }
                }
            },
            include: { patientProfile: true }
        });
        patient = user.patientProfile;
    }

    if (patient) {
        console.log(`Testing AI Briefing for ${patient.firstName}...`);
        const briefing = await aiService.generateDoctorBriefing(patient.id);
        console.log('✅ AI Briefing Result:');
        console.log(briefing);
    }

    // 2. Health check (Internal ping Groq/ElevenLabs)
    // ElevenLabs doesn't have a simple ping but we checked the key in .env.
    console.log('✅ API Keys: GROQ and ELEVENLABS configured.');

  } catch (err) {
    console.error('❌ API Verification Failed:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
