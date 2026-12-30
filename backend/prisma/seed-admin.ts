import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as bcrypt from 'bcrypt';

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// @ts-ignore
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Seeding admin user and system settings...');

  // Create admin user
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword || adminPassword.length < 12) {
    throw new Error(
      'Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (12 or more characters) first.',
    );
  }
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existing) {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        password: hashedPassword,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    console.log(`✅ Admin user created: ${admin.email} (ID: ${admin.id})`);
  } else {
    console.log(`ℹ️  Admin user already exists: ${adminEmail}`);
  }

  // Seed default system settings
  const defaults = [
    { key: 'platform_name', value: 'Bwino Health', category: 'GENERAL' },
    { key: 'maintenance_mode', value: 'false', category: 'GENERAL' },
    { key: 'default_language', value: 'ENGLISH', category: 'GENERAL' },
    { key: 'max_consultation_fee', value: '500', category: 'GENERAL' },
    { key: 'session_timeout_minutes', value: '60', category: 'SECURITY' },
    { key: 'max_login_attempts', value: '5', category: 'SECURITY' },
    { key: 'ai_model', value: 'llama-3.3-70b-versatile', category: 'AI' },
    { key: 'ai_temperature', value: '0.4', category: 'AI' },
    { key: 'smtp_from_name', value: 'Bwino Health', category: 'INTEGRATIONS' },
  ];

  for (const setting of defaults) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  console.log(`✅ ${defaults.length} system settings seeded.`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
