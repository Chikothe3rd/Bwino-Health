const { Client } = require('pg');
require('dotenv').config();
const client = new Client({
  connectionString: process.env.DATABASE_URL,
});
async function run() {
  try {
    await client.connect();
    const res = await client.query('SELECT 1');
    console.log('--- PG DIRECT CONNECT SUCCESS ---');
    console.log('Query result:', res.rows[0]);
  } catch (err) {
    console.error('PG CONNECT FAILED:', err.message);
  } finally {
    await client.end();
  }
}
run();
