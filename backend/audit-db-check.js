const { Client } = require('pg');
require('dotenv').config();

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    console.log('✅ 1.1 PostgreSQL is running and reachable');

    const tables = await client.query(`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
    `);
    console.log('✅ 1.3 Tables found:', tables.rows.length);
    console.log('   Tables:', tables.rows.map(r => r.tablename).join(', '));

    const hc = await client.query('SELECT count(*) as cnt FROM "HealthContent"');
    console.log('   HealthContent rows:', hc.rows[0].cnt);

    const users = await client.query('SELECT count(*) as cnt FROM "User"');
    console.log('   User rows:', users.rows[0].cnt);

  } catch (err) {
    console.error('❌ DB CHECK FAILED:', err.message);
  } finally {
    await client.end();
  }
}
main();
