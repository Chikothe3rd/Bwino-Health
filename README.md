# Bwino-Health

A health platform for Zambia. Patients can ask health questions in English, Bemba, Lozi or Tonga, record their vitals, see a doctor by video and find medicine at nearby pharmacies.

Built as my B.Sc. Computing dissertation, completed in June 2026.

> A student project, not a medical device. The health assistant gives general information, not a diagnosis. Paying for medicine is simulated: no money moves.

## What it does

| For | Features |
|---|---|
| Patients | AI health chat with voice, vitals tracking, video visits, health records, refill reminders |
| Doctors | Appointments, patient monitoring, notes, prescriptions, health passport scanning |
| Pharmacies | Stock, orders, prescriptions |
| Administrators | Verifying doctors and pharmacies, managing users, activity log |

The AI chat looks up matching articles in the project's own health library first and gives them to the language model with the question (retrieval-augmented generation).

## How it is built

| Folder | What it is |
|---|---|
| `frontend/` | Patient, doctor and pharmacy website: React, TypeScript, Vite |
| `admin/` | Administrator website: React, TypeScript, Vite |
| `backend/` | Server: NestJS, Prisma, PostgreSQL, Socket.IO |

AI services: Llama 3.3 and Whisper through Groq, ElevenLabs for speech, and MiniLM embeddings that run on the server.

## Run it

You need Node.js 22 or newer and PostgreSQL.

```bash
npm install
npm run install-all

# Copy each .env.example to .env, then fill in backend/.env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp admin/.env.example admin/.env

cd backend
npx prisma generate
npx prisma db push
npx ts-node -T prisma/seed-admin.ts   # creates the first administrator
cd ..

npm run dev
```

The website opens on port 5173 and the admin site on port 5174. New doctors must be verified in the admin site before they can see patients or take bookings.

## Security

- **Patient data:** open only to the patient and to verified doctors who are treating them. The rules are in one place, [`access.service.ts`](backend/src/access/access.service.ts).
- **Health notes:** encrypted with AES-256-GCM before they are saved.
- **Health documents:** never public. The server checks who is asking before it sends a file.
- **Health passport:** a code that expires after 10 minutes. Every scan is recorded and shown to the patient.
- **Sign-in:** hashed passwords, limited attempts and emailed reset codes. Suspending a user signs them out at once.
- **Secrets:** read from `.env`, which is never committed. The server won't start with a missing or short secret.

The security tests try real attacks, such as reading another patient's records or joining a stranger's video call. They need an empty PostgreSQL database:

```bash
cd backend
npm test
DATABASE_URL=postgresql://... npx prisma db push
TEST_DATABASE_URL=postgresql://... npm run test:e2e
```

## The research behind it

### The problem

Zambia's healthcare system faces a high patient-to-provider ratio, leading to long wait times and delayed triage, especially in underserved areas.

The Patient Barrier: Most existing digital health tools are English-only and feature complex, text-heavy interfaces. This creates a massive accessibility barrier for individuals with lower digital literacy or those who primarily speak local Zambian languages.

The Institutional Barrier: Healthcare workers are overwhelmed. They need a system that accurately captures patient data and triages urgency without adding administrative friction to their workflows.

### Finding out what people need

To ensure the platform solved actual pain points rather than relying on technical assumptions, I integrated deep user research into the development cycle:

Contextual Inquiry: Mapped the standard patient journey from symptom onset to clinic visitation to understand where a digital intervention would be most effective.

Digital Literacy Assessment: Evaluated how target users interacted with standard mobile applications to identify common UI friction points.

Institutional Needs Gathering: Researched the workflow requirements for remote patient monitoring to ensure the data output was actually useful to medical professionals.

### What changed after feedback

Continuous usability testing during the prototyping phase directly influenced the final product architecture:

Shift to Multilingual AI Assistance:

Feedback: Early testing revealed that text-based, English-only symptom checkers alienated a significant portion of the test group.

UI Solution: Integrated multilingual AI capabilities, allowing users to interact with the system using natural language that reflects their local context, dramatically lowering the barrier to entry.

Minimalist, Task-Oriented UI:

Feedback: Users with lower digital literacy became lost in nested menus and complex health dashboards.

UI Solution: Redesigned the interface to be strictly linear and action-oriented. The cognitive load was reduced by guiding the user through one clear step at a time (e.g., "Describe your symptoms" → "View next steps").

Frictionless Telemedicine Integration:

Feedback: Patients needed a clear bridge between the AI triage and a human doctor. If the hand-off was confusing, trust in the system dropped.

UI Solution: Built a seamless transition protocol within the interface where high-risk triage results automatically trigger a prominent, one-tap "Connect with a Doctor" pathway.

## More

- [System overview](SYSTEM_OVERVIEW.md)
- [User manual](USER_MANUAL.md)

Made by [Chikoma Sakala](https://chikoma-portfolio.vercel.app).
