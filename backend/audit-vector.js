const { Client } = require('pg');
require('dotenv').config();

async function checkVector() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('--- DB EXTENSION CHECK ---');
    const res = await client.query("SELECT * FROM pg_available_extensions WHERE name = 'vector';");
    if (res.rows.length > 0) {
      console.log('pgvector is AVAILABLE. Version:', res.rows[0].default_version);
      const installed = await client.query("SELECT * FROM pg_extension WHERE extname = 'vector';");
      if (installed.rows.length > 0) {
        console.log('pgvector is already INSTALLED.');
      } else {
        console.log('pgvector is NOT YET INSTALLED. Attempting installation...');
        try {
          await client.query('CREATE EXTENSION IF NOT EXISTS vector;');
          console.log('pgvector INSTALLED SUCCESSFULLY.');
        } catch (e) {
          console.error('Failed to install pgvector:', e.message);
        }
      }
    } else {
      console.log('pgvector is NOT AVAILABLE in this PostgreSQL instance.');
    }
  } catch (err) {
    console.error('Check failed:', err.message);
  } finally {
    await client.end();
  }
}

checkVector();
