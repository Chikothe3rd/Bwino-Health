import * as dotenv from 'dotenv';
dotenv.config();
console.log('DATABASE_URL is:', process.env.DATABASE_URL ? 'PRESENT' : 'MISSING');
if (process.env.DATABASE_URL) {
  console.log('URL starts with:', process.env.DATABASE_URL.substring(0, 20));
}
