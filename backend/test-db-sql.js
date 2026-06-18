const { Client } = require('pg');
require('dotenv').config({ path: '.env' });

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

async function run() {
  try {
    console.log('--- Bwino Health 4.0 Database Verification (Direct SQL) ---');
    await client.connect();
    
    // Check tables
    const tables = [
      'HealthContent',
      'HealthJourney',
      'JourneyMilestone',
      'UserJourney',
      'PharmacyProfile',
      'PatientProfile',
      'DoctorProfile'
    ];
    
    for (const table of tables) {
      try {
        const res = await client.query(`SELECT count(*) FROM "${table}"`);
        console.log(`✅ Table "${table}": ${res.rows[0].count} rows.`);
      } catch (e) {
        console.error(`❌ Table "${table}" CHECK FAILED:`, e.message);
      }
    }
    
    // Check sync metadata
    const syncRes = await client.query(`SELECT count(*) FROM "PharmacyProfile" WHERE "lastSyncAt" IS NOT NULL`);
    console.log(`ℹ️ Pharmacy Syncs recorded: ${syncRes.rows[0].count}`);

  } catch (err) {
    console.error('DATABASE CONNECT FAILED:', err.message);
  } finally {
    await client.end();
  }
}
run();
