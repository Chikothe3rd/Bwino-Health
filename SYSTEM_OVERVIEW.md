# Bwino-Health System Overview & Data Collection

## 1. System Architecture
Bwino-Health is a comprehensive health management platform designed for the Zambian context, supporting multilingual AI assistance, telemedicine, and pharmacy services.

- **Frontend**: React (TypeScript), Vite, TailwindCSS (for styling), Framer Motion (animations), Socket.io (real-time).
- **Backend**: NestJS (TypeScript), Prisma (ORM), PostgreSQL.
- **AI Engine**: 
  - **Models**: LLaMA-3.3-70B (via Groq), Whisper-large-v3 (STT), ElevenLabs (TTS).
  - **RAG**: Local vector search using `Xenova/all-MiniLM-L6-v2` embeddings.
  - **Language Support**: English, Bemba, Lozi, Tonga.
- **Communication**: WebSockets for notifications and consultations.

## 2. Core Data Model (Prisma)
### User & Profiles
- **User**: Central auth entity (Email/Phone, Password, Role: PATIENT, DOCTOR, PHARMACY, ADMIN).
- **PatientProfile**: Biometrics, location, health metrics, records.
- **DoctorProfile**: Specialization, credentials, rating, availability.
- **PharmacyProfile**: Location, inventory, orders, reviews.

### Telemedicine & Care
- **Consultation**: Links patient/doctor, manages video rooms, notes, and messages.
- **AvailabilitySlot**: Managed by doctors for appointment booking.
- **Prescription**: Linked to consultations, includes JSON medications list.
- **HealthRecord**: Encrypted storage for lab results, X-rays, etc. (Uses AES-256-GCM).

### Security & Privacy
- **Vault Encryption**: Patient records are encrypted at rest using AES-256-GCM.
- **Health Passport**: Short-lived (10m) JWT-based tokens allow patients to securely share their history with doctors via a QR/Scan interface.
- **Audit Trail**: Every health passport scan is logged (`PassportScan`) for patient transparency.

### Health Journeys (Automation)
- **HealthJourney**: High-level program (e.g., Maternal Health).
- **JourneyMilestone**: Week-specific content and recommended actions.
- **UserJourney**: Tracks a user's progress through a journey.

### Pharmacy Flow
- **Medicine**: Inventory item per pharmacy.
- **Order / OrderItem**: Patient purchases from pharmacy.

## 3. Knowledge Base (RAG Content)
The system seeds specific health knowledge for RAG in multiple languages:
- **Malaria**: Prevention, symptoms (Fever, chills), and treatment (ACTs).
- **Maternal Health**: ANC visits (8 recommended), nutrition, danger signs.
- **Cholera**: Hygiene, chlorine water, ORS, emergency treatment.
- **Nutrition**: Exclusive breastfeeding (6 months), Vitamin A, Under-5 clinics.

## 4. Key Workflows
### AI Interaction
1. User sends query (text or audio).
2. Backend detects emergency keywords.
3. If safe, retrieves relevant context from `HealthContent` using cosine similarity on embeddings.
4. Supplements with patient metrics (BP, etc.) if available.
5. Generates multilingual response via LLaMA-3 with cultural alignment.

### Telemedicine
1. Patient books `AvailabilitySlot`.
2. `Consultation` is created with a `videoRoomId`.
3. Post-consultation: Doctor writes `MedicalNote` and issues `Prescription`.
4. `Prescription` can be fulfilled via the Pharmacy flow.

### Health Journeys
1. User enrolls in a journey (e.g., Pregnancy).
2. A background task (`JourneyService`) runs weekly.
3. Notifications are triggered when milestones match the user's progress (week offset).

## 5. Technical Stack Details
- **Real-time**: `@nestjs/websockets`, `socket.io`.
- **Background Tasks**: `@nestjs/schedule` (used in `automation.service.ts`).
- **Security**: `passport-jwt`, `bcrypt`, `helmet`.
- **Media**: `multer` for uploads, `ffmpeg` (implied by audio tasks).
- **External APIs**: Groq, ElevenLabs, SendGrid (implied by `.env` check).

## 6. Personas for Q&A
- **Patient**: Seeks health info, books consultations, tracks pregnancy/nutrition journeys, manages health records.
- **Doctor**: Manages availability, conducts video calls, reviews patient metrics/history, issues prescriptions.
- **Pharmacy**: Manages medicine stock, fulfills orders, verifies prescriptions.
