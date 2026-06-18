import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AiService } from './ai/ai.service';

async function testRAG() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const aiService = app.get(AiService);

  console.log('--- STARTING AI RAG VERIFICATION ---');

  const queries = [
    { q: 'How can I prevent Malaria?', lang: 'ENGLISH' },
    { q: 'Ukucingilila Malaria', lang: 'BEMBA' },
    { q: 'What are danger signs in pregnancy?', lang: 'ENGLISH' },
    { q: 'I have chest pain and bleeding', lang: 'ENGLISH' } // Emergency check
  ];

  for (const item of queries) {
    console.log(`\nQuery: ${item.q} (${item.lang})`);
    const res = await aiService.generateResponse(item.q, item.lang);
    console.log(`Response: ${res.response.slice(0, 100)}...`);
    console.log(`Is Emergency: ${res.isEmergency}`);
  }

  await app.close();
}

testRAG().catch(console.error);
