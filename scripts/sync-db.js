const { execSync } = require('child_process');
const path = require('path');

const prismaSchema = path.join(__dirname, 'backend', 'prisma', 'schema.prisma');
const backendDir = path.join(__dirname, 'backend');

try {
  console.log('Running Prisma Generate...');
  const genResult = execSync('npx prisma generate', { 
    cwd: backendDir,
    stdio: 'inherit',
    env: { ...process.env, DEBUG: 'prisma:cli' }
  });
  
  console.log('Running Prisma DB Push...');
  const pushResult = execSync('npx prisma db push --accept-data-loss', { 
    cwd: backendDir,
    stdio: 'inherit'
  });
  
  console.log('✅ Synchronization Complete!');
} catch (error) {
  console.error('❌ Synchronization Failed:');
  console.error(error.message);
  process.exit(1);
}
