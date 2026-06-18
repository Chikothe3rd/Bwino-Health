const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const dotenv = require('dotenv');
dotenv.config();

// Use the same embedding logic as the service
async function getExtractor() {
    const { pipeline } = await import('@xenova/transformers');
    return await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
        quantized: true,
    });
}

function cosineSimilarity(vecA, vecB) {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function runAudit() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    const prisma = new PrismaClient({ adapter });
    
    const extractor = await getExtractor();
    
    const testScenarios = [
        { lang: 'ENGLISH', query: 'What are the danger signs during pregnancy?', expectedTopic: 'Maternal' },
        { lang: 'BEMBA', query: 'Nshila nshi ya kucingilila Malaria?', expectedTopic: 'Malaria' },
        { lang: 'LOZI', query: 'Ki litaluso mañi za butuku bwa Kolera?', expectedTopic: 'Cholera' },
        { lang: 'TONGA', query: 'Inzila nzi zyakulya kabotu kumwana?', expectedTopic: 'Nutrition' }
    ];

    console.log('--- RAG AUDIT START ---');

    for (const scenario of testScenarios) {
        console.log(`\nScenario: [${scenario.lang}] Query: "${scenario.query}"`);
        
        const output = await extractor(scenario.query, { pooling: 'mean', normalize: true });
        const queryEmbedding = Array.from(output.data);

        const allContent = await prisma.healthContent.findMany();
        const scored = allContent.map(c => {
            let sim = cosineSimilarity(queryEmbedding, c.embedding);
            
            const langMap = {
                'ENGLISH': '(English)',
                'BEMBA': '(Bemba)',
                'LOZI': '(Lozi)',
                'TONGA': '(Tonga)'
            };
            const langMarker = langMap[scenario.lang];
            if (langMarker && c.title.includes(langMarker)) {
                sim += 0.2;
            }
            
            return {
                title: c.title,
                similarity: sim
            };
        });

        scored.sort((a, b) => b.similarity - a.similarity);
        
        console.log('Top 3 Matches:');
        scored.slice(0, 3).forEach((s, i) => {
            console.log(`${i+1}. ${s.title} (Score: ${s.similarity.toFixed(4)})`);
        });

        const bestMatch = scored[0];
        if (bestMatch.similarity > 0.4) {
            console.log(`✅ SUCCESS: Strong match found for ${scenario.lang}`);
        } else {
            console.log(`⚠️ WARNING: Weak match (Score: ${bestMatch.similarity.toFixed(4)})`);
        }
    }

    await prisma.$disconnect();
    await pool.end();
}

runAudit();
