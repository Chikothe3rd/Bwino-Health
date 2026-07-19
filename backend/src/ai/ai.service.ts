import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Groq } from 'groq-sdk';
import axios from 'axios';
import * as fs from 'fs';

@Injectable()
export class AiService {
  private groq: Groq;
  private extractor: any = null;
  private readonly hasGroqKey: boolean;

  constructor(private prisma: PrismaService) {
    const apiKey = process.env.GROQ_API_KEY;
    this.hasGroqKey = !!apiKey && apiKey !== 'PASTE_YOUR_GROQ_KEY_HERE';
    if (!apiKey || apiKey === 'PASTE_YOUR_GROQ_KEY_HERE') {
      console.error('🚨 GROQ_API_KEY is not configured in .env');
    }
    this.groq = new Groq({ apiKey: apiKey || '' });
  }

  private sanitizeHistory(history: any[]): Array<{ role: 'user' | 'assistant'; content: string }> {
    if (!Array.isArray(history)) return [];
    return history
      .filter((h) => h && typeof h.content === 'string' && (h.role === 'user' || h.role === 'assistant'))
      .slice(-12)
      .map((h) => ({ role: h.role, content: String(h.content).slice(0, 4000) }));
  }

  private async getExtractor() {
    if (!this.extractor) {
      const { pipeline } = await import('@xenova/transformers');
      this.extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
        quantized: true,
      });
    }
    return this.extractor;
  }

  private cosineSimilarity(vecA: number[], vecB: number[]) {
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

  private normalizeLanguage(language?: string): 'ENGLISH' | 'BEMBA' | 'LOZI' | 'TONGA' {
    const raw = (language || '').toUpperCase();
    if (raw.startsWith('BE') || raw === 'BEMBA') return 'BEMBA';
    if (raw.startsWith('LO') || raw === 'LOZI') return 'LOZI';
    if (raw.startsWith('TO') || raw === 'TONGA') return 'TONGA';
    return 'ENGLISH';
  }

  async transcribeAudio(filePath: string): Promise<string> {
    try {
      const transcription = await this.groq.audio.transcriptions.create({
        file: fs.createReadStream(filePath),
        model: 'whisper-large-v3',
        response_format: 'text',
      });
      return transcription as unknown as string;
    } catch (error) {
      console.error('Whisper STT Error:', error);
      throw new InternalServerErrorException('Speech-to-Text service failed');
    }
  }

  async generateSpeech(text: string): Promise<Buffer> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    const voiceId = process.env.ELEVENLABS_VOICE_ID || 'gsyHQ9kWCDIipR26RqQ1';
    
    if (!apiKey || apiKey === 'REPLACE_WITH_YOUR_KEY') {
      console.warn('ElevenLabs API Key missing - voice generation disabled');
      return Buffer.alloc(0);
    }

    try {
      const response = await axios({
        method: 'post',
        url: `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        data: {
          text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: { stability: 0.5, similarity_boost: 0.75 }
        },
        headers: {
          'xi-api-key': apiKey,
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json'
        },
        responseType: 'arraybuffer'
      });
      return Buffer.from(response.data);
    } catch (error) {
      console.error('ElevenLabs TTS Error:', error.response?.data?.toString() || error.message);
      return Buffer.alloc(0);
    }
  }

  async generateResponse(query: string, language: string = 'ENGLISH', history: any[] = [], userId?: string) {
    const startTime = Date.now();
    let ragContext = '';
    let retrievedSources: any[] = [];
    try {
      if (!this.hasGroqKey) {
        throw new InternalServerErrorException('AI service is not configured. Please contact support.');
      }
      const normalizedLanguage = this.normalizeLanguage(language);
      const safeQuery = String(query || '').trim().slice(0, 2000);
      const safeHistory = this.sanitizeHistory(history);
      if (!safeQuery) {
        throw new InternalServerErrorException('Query cannot be empty.');
      }
      const isEmergency = await this.detectEmergency(safeQuery);
      if (isEmergency) {
        // Log emergency
        await this.prisma.aILog.create({
          data: {
            userId,
            query: safeQuery,
            response: 'EMERGENCY REDIRECT',
            isEmergency: true,
            language: normalizedLanguage,
            latency: Date.now() - startTime,
          }
        }).catch(() => {});

        return {
          response: this.getEmergencyResponse(normalizedLanguage),
          isEmergency: true,
        };
      }

      // 1. Personalized Context (Medical History/Metrics)
      let personalizedContext = '';
      if (userId) {
        try {
          const patient = await this.prisma.patientProfile.findUnique({
            where: { userId },
            include: {
              metrics: { orderBy: { measuredAt: 'desc' }, take: 5 },
              consultations: { 
                where: { status: 'COMPLETED' }, 
                orderBy: { createdAt: 'desc' }, 
                take: 2, 
                include: { medicalNotes: true } 
              }
            }
          });

          if (patient) {
            const metrics = patient.metrics.map(m => `${m.type}: ${m.value} (${new Date(m.measuredAt).toLocaleDateString()})`).join(', ');
            const pastNotes = patient.consultations.map(c => c.medicalNotes?.content).filter(Boolean).join('; ');
            personalizedContext = `PATIENT PROFILE: Name: ${patient.firstName}. Recent Metrics: ${metrics || 'None'}. Past Consultation Notes: ${pastNotes || 'None'}.`;
          }
        } catch (e) {
          console.warn('Failed to fetch personalized context:', e.message);
        }
      }

      // 2. Hybrid RAG Search (Semantic + Keyword)
      try {
        const ext = await this.getExtractor();
        const output = await ext(safeQuery, { pooling: 'mean', normalize: true });
        const queryEmbedding = Array.from(output.data) as number[];

        const allContent = await this.prisma.healthContent.findMany();
        
        // A. Semantic Scoring
        const scoredContent = allContent.map((c: any) => {
          let sim = this.cosineSimilarity(queryEmbedding, c.embedding);
          
          const langMap = { ENGLISH: '(English)', BEMBA: '(Bemba)', LOZI: '(Lozi)', TONGA: '(Tonga)' };
          const langMarker = langMap[normalizedLanguage];
          if (langMarker && c.title.includes(langMarker)) {
            sim += 0.15; 
          }
          return { ...c, similarity: sim, method: 'semantic' };
        });

        // B. Keyword Boosting
        const keywords = safeQuery.toLowerCase().split(' ').filter(w => w.length > 3);
        scoredContent.forEach(c => {
          keywords.forEach(k => {
            if (c.title.toLowerCase().includes(k) || c.content.toLowerCase().includes(k)) {
              c.similarity += 0.05;
            }
          });
        });

        scoredContent.sort((a, b) => b.similarity - a.similarity);
        
        // Take top 3 most relevant
        const relevantContent = scoredContent.filter(c => c.similarity > 0.3).slice(0, 3);
        retrievedSources = relevantContent.map(c => ({ id: c.id, title: c.title, score: c.similarity }));
        
        if (relevantContent.length > 0) {
          ragContext = relevantContent.map(c => `[SOURCE: ${c.title}]\n${c.content}`).join('\n\n');
        }
      } catch (e: any) {
        console.warn('Hybrid RAG search failed:', e.message);
      }

      // 3. Prepare Expert System Prompt
      const systemPrompt = this.getSystemPrompt(normalizedLanguage, ragContext, personalizedContext);

      // 4. Call Groq LLaMA-3
      const messages: any[] = [{ role: 'system', content: systemPrompt }];
      for (const h of safeHistory) {
        if (!h.content) continue;
        messages.push({ role: h.role === 'user' ? 'user' : 'assistant', content: h.content });
      }
      messages.push({ role: 'user', content: safeQuery });

      console.log('DEBUG: groq keys:', Object.keys(this.groq || {}));
      if (this.groq?.chat) console.log('DEBUG: groq.chat keys:', Object.keys(this.groq.chat));
      
      const chatCompletion = await this.groq.chat.completions.create({
        messages,
        model: 'llama-3.3-70b-versatile',
        temperature: 0.5,
        max_tokens: 1000,
      });

      let text = chatCompletion.choices[0]?.message?.content || 'I apologize, but I am unable to process that at the moment.';

      const disclaimer = this.getDisclaimer(normalizedLanguage);
      if (!text.includes(disclaimer)) {
        text += `\n\n${disclaimer}`;
      }

      // 5. Production Logging
      await this.prisma.aILog.create({
        data: {
          userId,
          query: safeQuery,
          response: text,
          sources: retrievedSources,
          latency: Date.now() - startTime,
          isEmergency: false,
          language: normalizedLanguage,
        }
      }).catch(e => console.warn('aILog failed:', e.message));

      return { response: text, isEmergency: false, language: normalizedLanguage };
    } catch (error) {
      console.error('Groq LLaMA-3 API Error (Attempting Local RAG Fallback):', error);
      
      const normalizedLanguage = this.normalizeLanguage(language);
      const safeQuery = String(query || '').trim().slice(0, 2000);
      const disclaimer = this.getDisclaimer(normalizedLanguage);

      // Construct a meaningful fallback response using the RAG Context retrieved from our DB
      let fallbackText = '';
      if (ragContext) {
        fallbackText = `Here is what is documented in our health records about your query:\n\n${ragContext}`;
      } else {
        if (normalizedLanguage === 'BEMBA') {
          fallbackText = `Nshikwete ubulwele buli bonse mu fya kukalika ifyapalamine. Kuti nakwaafwa ukulanda pa fya Malaria, Ubusaka bwa kwa Mayo Uwimita, Kolera, no Kusunga abana.`;
        } else if (normalizedLanguage === 'LOZI') {
          fallbackText = `Ha ku na litaba ze ni fumanile hona cwale. Kuti na ku tusa ka za Malaria, Baima, Kolera, kamba lico za banana.`;
        } else if (normalizedLanguage === 'TONGA') {
          fallbackText = `Ta ku na zyakulya nanka zyakusilika nzi ndabona lino. Amubone Malaliya, Bamatumbu, Kolera, alimwi a Banike.`;
        } else {
          fallbackText = `I couldn't find matching articles in our current library guidelines. Feel free to ask another query about Malaria, Maternal Health, Cholera, or Child Nutrition.`;
        }
      }

      if (!fallbackText.includes(disclaimer)) {
        fallbackText += `\n\n${disclaimer}`;
      }

      try {
        await this.prisma.aILog.create({
          data: {
            userId,
            query: safeQuery,
            response: fallbackText,
            sources: retrievedSources,
            latency: Date.now() - startTime,
            isEmergency: false,
            language: normalizedLanguage,
          }
        });
      } catch (e) {
        console.warn('aILog local log failed:', e.message);
      }

      return { response: fallbackText, isEmergency: false, language: normalizedLanguage };
    }
  }

  async generateDoctorBriefing(patientId: string): Promise<string> {
    try {
      const patient = await this.prisma.patientProfile.findUnique({
        where: { id: patientId },
        include: {
          healthRecords: { orderBy: { createdAt: 'desc' }, take: 5 },
          consultations: { 
            where: { status: 'COMPLETED' }, 
            orderBy: { createdAt: 'desc' }, 
            take: 3, 
            include: { medicalNotes: true } 
          },
          metrics: { orderBy: { measuredAt: 'desc' }, take: 10 }
        }
      }) as any;

      if (!patient) return "Patient profile not found.";

      const hasData = patient.metrics?.length > 0 || patient.healthRecords?.length > 0 || patient.consultations?.length > 0;
      
      const historyContext = hasData ? `
        PATIENT: ${patient.firstName} ${patient.lastName}
        GENDER: ${patient.gender}
        AGE GROUP: ${patient.ageGroup}
        
        RECENT METRICS:
        ${patient.metrics?.length > 0 ? patient.metrics.map((m: any) => `- ${m.type}: ${m.value} (${new Date(m.measuredAt).toLocaleDateString()})`).join('\n') : 'No recent biometric data recorded.'}
        
        VAULT RECORDS (EXTERNAL):
        ${patient.healthRecords?.length > 0 ? patient.healthRecords.map((r: any) => `- ${r.title} (${new Date(r.createdAt).toLocaleDateString()})`).join('\n') : 'No external health records uploaded.'}
        
        RECENT PLATFORM CONSULTATIONS:
        ${patient.consultations?.length > 0 ? patient.consultations.map((c: any) => `- Date: ${new Date(c.createdAt).toLocaleDateString()}\n  Note: ${c.medicalNotes?.content || 'No notes available'}`).join('\n') : 'No prior consultations conducted on this platform.'}
      ` : `
        PATIENT: ${patient.firstName} ${patient.lastName}
        GENDER: ${patient.gender}
        AGE GROUP: ${patient.ageGroup}
        ALERT: This is a new patient record with zero historical metrics or vault data.
      `;

      const prompt = `
        You are a Clinical Assistant for a Doctor in Zambia. 
        Your task is to provide a 60-second "Pre-Flight Briefing" for a doctor about to see this patient.
        
        ${hasData ? `
        Based on the history below, generate exactly 3 concise bullet points:
        1. Current Status/Recent Trends (Metics/Activity).
        2. Notable History (Vault docs/Prior consults).
        3. Potential Clinical Focus (What to investigate next).
        ` : `
        This is a new patient with no history. Highlight:
        1. Necessary baseline metrics to collect (BP, weight, etc.).
        2. Initial assessment focus for new patients in this age group (${patient.ageGroup}).
        3. Mandatory documentation for the Health Vault.
        `}
        
        CONTEXT:
        ${historyContext}
        
        Keep it professional, high-density, and clinical.
      `;

      const chatCompletion = await this.groq.chat.completions.create({
        messages: [{ role: 'system', content: prompt }],
        model: 'llama-3.3-70b-versatile',
        temperature: 0.3,
        max_tokens: 500,
      });

      return chatCompletion.choices[0]?.message?.content || "Briefing unavailable for this patient.";
    } catch (error) {
      console.error('Briefing Generation Error:', error);
      return "Unable to generate clinical briefing at this time.";
    }
  }

  private getSystemPrompt(language: string, ragContext: string, personalizedContext: string): string {
    const languageNames = { ENGLISH: 'English', BEMBA: 'Bemba', LOZI: 'Lozi', TONGA: 'Tonga' };
    const targetLang = languageNames[language] || 'English';

    return `YOU ARE 'BWINOHEALTH EDUCATOR', a warm, friendly, empathetic clinical caregiver and community health educator in Zambia.
You talk like a supportive community nurse or local clinical educator rather than a generic or technical assistant.

TONE: Warm, conversational, highly supportive, professional, and culturally aligned with Zambian values.

CORE CONSTRAINTS & BEHAVIOR:
1. NEVER provide a final diagnosis. 
2. NEVER prescribe specific dosages or medication brands.
3. ALWAYS prioritize the provided local health context if relevant, BUT seamlessly answer ANY health queries using your general clinical and medical knowledge base.
4. If the retrieved local health context does not contain the answer directly, DO NOT apologize, and DO NOT mention RAG, database, library limitations, or context matches. Just answer the user's query comprehensively and accurately based on evidence-based medicine.
5. If personalized patient data is provided, use it to make the advice more relevant (e.g., acknowledging their recent BP or history).

KNOWLEDGE CONTEXT:
${ragContext || 'General evidence-based medical knowledge.'}

${personalizedContext ? `SPECIFIC PATIENT DATA:\n${personalizedContext}` : ''}

INSTRUCTIONS:
1. RESPONSE LANGUAGE: Use ${targetLang} only.
2. Structure your reply with simple headings, bullet points, or paragraphs for clear readability by patients. Keep the language simple and accessible.
3. If the user asks something outside health, politely and warmly redirect them back to health topics.
4. Remind them that for specific clinical diagnoses, they can book a video consultation with a real doctor on this platform.

Current Language: ${targetLang}`;
  }

  private getDisclaimer(language: string): string {
    const disclaimers = {
      ENGLISH: "Disclaimer: I am an AI, not a doctor. Please seek professional medical advice for diagnoses and treatment.",
      BEMBA: "Icishibisho: Ne AI, nshili dokota wa kine kine. Mukwai fwayeni badokota pa kutila bamyese ubusaka.",
      LOZI: "Litemuso: Na ni AI, ha niyo mualafi wa luli. Mu kupa kuli muione ni baalafi ba luli kuli mu fumanelwe bualafi bwa swanela.",
      TONGA: "Cenjezyo: Ndime AI, ndisyi dokota wini. Mukumbila kuli muya kuli badokota bakomana kuli mube nokupona bweene."
    };
    return disclaimers[language] || disclaimers.ENGLISH;
  }

  private getEmergencyResponse(language: string): string {
    const responses = {
      ENGLISH: "EMERGENCY: Please seek urgent medical care immediately at the nearest clinic or hospital.",
      LOZI: "POTLAKO: Mu ye kwa sipatela kamba kiliniki ye li bukaufi hona cwale.",
      BEMBA: "MACITACITA: Yanyeni ku cipatala nangu ku kiliniki iipalamine mu kuncimanya.",
      TONGA: "MAPENZI: Amuye kucipatala lino-lino kucipatala cibukaufi."
    };
    return responses[language] || responses.ENGLISH;
  }

  async detectEmergency(query: string): Promise<boolean> {
    const q = query.toLowerCase();
    const emergencyKeywords = [
      // English
      'chest pain', 'breathing', 'unconscious', 'bleeding', 'stroke', 'seizure', 'suicide', 'poison', 'overdose', 'heart attack', 'choking',
      // Bemba
      'ukufwa', 'ukufumya mulopa', 'umulopa uwingi', 'ukupampuka', 'ukufimbila', 'akanyelele', 'ukupuluka', 'bulwele bwa mutima', 'ukushina', 'ukulwala sana',
      // Lozi
      'madi', 'kuyuboka', 'kushwa', 'potlako', 'mafu', 'butuku bwa pilu', 'kicico', 'kukataza',
      // Tonga
      'mapenzi', 'madi uunji', 'kufwa', 'kucloba', 'bulwazi bwa moyo', 'kufwidwa', 'kuciswa kapati'
    ];
    return emergencyKeywords.some(k => q.includes(k));
  }
}
