import { randomBytes } from 'crypto';

// The tests create and change data, so they only use a database named for them.
if (!process.env.TEST_DATABASE_URL) {
  throw new Error('Set TEST_DATABASE_URL to an empty PostgreSQL database.');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex');
process.env.GROQ_API_KEY = ''; // No test talks to an outside service.
