const { Client } = require('pg');
const Groq = require('groq-sdk');
require('dotenv').config();

async function verifyDB() {
  console.log('--- Step 1: Database Verification ---');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    const res = await client.query('SELECT count(*) FROM "HealthContent"');
    console.log('✅ DB Connected. HealthContent count:', res.rows[0].count);
    return true;
  } catch (err) {
    console.error('❌ DB Verification FAILED:', err.message);
    return false;
  } finally {
    await client.end();
  }
}

async function verifyAI() {
  console.log('\n--- Step 2: AI Service Verification ---');
  if (!process.env.GROQ_API_KEY) {
    console.error('❌ GROQ_API_KEY is missing!');
    return false;
  }
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  try {
    const chatCompletion = await groq.chat.completions.create({
      messages: [{ role: 'user', content: 'What is malaria?' }],
      model: 'llama-3.3-70b-versatile',
      max_tokens: 50,
    });
    console.log('✅ AI responded. First few words:', chatCompletion.choices[0]?.message?.content.substring(0, 50));
    return true;
  } catch (err) {
    console.error('❌ AI Verification FAILED:', err.message);
    return false;
  }
}

async function run() {
  const dbOk = await verifyDB();
  const aiOk = await verifyAI();
  
  console.log('\n--- FINAL VERIFICATION STATUS ---');
  if (dbOk && aiOk) {
    console.log('🌟 SYSTEM IS READY 🌟');
  } else {
    console.log('⚠️ SYSTEM HAS ISSUES ⚠️');
  }
}

run();
