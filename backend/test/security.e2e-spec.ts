import { JwtService } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import { AddressInfo } from 'net';
import { join } from 'path';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { configureApp } from '../src/configure-app';
import { PrismaService } from '../src/prisma/prisma.service';

/** Tries the things an attacker would, and the everyday uses beside them. */
describe('Security', () => {
  let app: NestExpressApplication;
  let db: PrismaService;
  let jwt: JwtService;
  let url: string;
  const files: string[] = [];
  const sockets: Socket[] = [];

  const tokenFor = (id: string) => jwt.sign({ sub: id });
  const as = (user: { id: string }) => ({
    Authorization: `Bearer ${tokenFor(user.id)}`,
  });
  const api = () => request(app.getHttpServer());

  const name = { firstName: 'Test', lastName: 'Person' };
  async function makeUser(role: string, profile: object = {}) {
    return db.user.create({
      data: {
        email: `${randomUUID()}@example.test`,
        password: await bcrypt.hash('correct horse', 4),
        role: role as 'PATIENT',
        ...profile,
      },
      include: {
        patientProfile: true,
        doctorProfile: true,
        pharmacyProfile: true,
      },
    });
  }
  const makePatient = () =>
    makeUser('PATIENT', { patientProfile: { create: name } });
  const makeDoctor = (isVerified = true) =>
    makeUser('DOCTOR', {
      doctorProfile: {
        create: {
          ...name,
          specialization: 'GP',
          credentials: 'MBChB',
          isVerified,
        },
      },
    });
  const makePharmacy = () =>
    makeUser('PHARMACY', { pharmacyProfile: { create: { name: 'Store' } } });

  const makeConsultation = (
    patient: Awaited<ReturnType<typeof makePatient>>,
    doctor: Awaited<ReturnType<typeof makeDoctor>>,
  ) =>
    db.consultation.create({
      data: {
        patientId: patient.patientProfile!.id,
        doctorId: doctor.doctorProfile!.id,
        status: 'SCHEDULED',
        scheduledFor: new Date(),
        videoRoomId: randomUUID(),
      },
    });

  function makeFile(extension: string) {
    const file = `${randomUUID()}.${extension}`;
    fs.writeFileSync(join(process.cwd(), 'uploads', file), 'file contents');
    files.push(file);
    return file;
  }

  beforeAll(async () => {
    fs.mkdirSync(join(process.cwd(), 'uploads'), { recursive: true });
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configureApp(module.createNestApplication<NestExpressApplication>());
    await app.listen(0);
    url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    db = app.get(PrismaService);
    jwt = app.get(JwtService, { strict: false });
  });

  afterAll(async () => {
    sockets.forEach((s) => s.disconnect());
    files.forEach((f) =>
      fs.rmSync(join(process.cwd(), 'uploads', f), { force: true }),
    );
    await app?.close();
  });

  describe('accounts', () => {
    it('has no way to reset an admin password without proof', async () => {
      const admin = await makeUser('ADMIN');
      await api()
        .post('/auth/admin-reset-password')
        .send({ email: admin.email, newPassword: 'attacker-password' })
        .expect(404);
    });

    it('does not let anyone register as an admin', async () => {
      await api()
        .post('/auth/register')
        .send({ email: `${randomUUID()}@example.test`, password: 'long enough', role: 'ADMIN' })
        .expect(400);
    });

    it('registers a patient with the form the website sends', async () => {
      const email = `${randomUUID()}@example.test`;
      const { body } = await api()
        .post('/auth/register')
        .send({
          firstName: 'Mary', lastName: 'Banda', email, phoneNumber: '', password: 'long enough',
          credentials: '', businessName: '', address: '', gender: 'FEMALE', age: '',
          ageGroup: 'ADULT', university: '', experience: '', location: 'Lusaka', role: 'PATIENT',
        })
        .expect(201);
      expect(body.access_token).toBeTruthy();
      await api().post('/auth/login').send({ email, password: 'long enough' }).expect(201);
      await api().post('/auth/login').send({ email, password: 'wrong' }).expect(401);
    });

    it('starts new doctors and pharmacies as unverified', async () => {
      const email = `${randomUUID()}@example.test`;
      await api()
        .post('/auth/register')
        .send({ email, password: 'long enough', role: 'PHARMACY', businessName: 'Shop' })
        .expect(201);
      const user = await db.user.findUnique({
        where: { email },
        include: { pharmacyProfile: true },
      });
      expect(user?.pharmacyProfile?.isVerified).toBe(false);
    });

    it('signs out a suspended user at once', async () => {
      const user = await makePatient();
      await api().get('/users/profile').set(as(user)).expect(200);
      await db.user.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } });
      await api().get('/users/profile').set(as(user)).expect(401);
    });

    it('never sends password hashes', async () => {
      const patient = await makePatient();
      const doctor = await makeDoctor();
      const { id } = await makeConsultation(patient, doctor);
      const replies = [
        await api().get('/users/profile').set(as(patient)),
        await api().get('/health-vault').set(as(patient)),
        await api().post(`/scheduling/consultations/${id}/confirm`).set(as(doctor)),
        await api().post(`/scheduling/consultations/${id}/cancel`).set(as(patient)).send({}),
      ];
      for (const reply of replies) {
        expect(reply.status).toBeLessThan(300);
        expect(reply.text).not.toContain('$2b$');
        expect(reply.text).not.toContain('"password"');
      }
    });
  });

  describe('password reset codes', () => {
    async function requestCode(email: string) {
      const auth = app.get(AuthService);
      let html = '';
      (auth as unknown as { transporter: object }).transporter = {
        sendMail: (mail: { html: string }) => {
          html = mail.html;
          return Promise.resolve();
        },
      };
      const reply = await auth.forgotPassword(email);
      return { auth, reply, pin: />\s*(\d{6})\s*</.exec(html)![1] };
    }

    it('are only sent by email and never stored readably', async () => {
      const user = await makePatient();
      const { reply, pin } = await requestCode(user.email);
      expect(JSON.stringify(reply)).not.toContain(pin);
      const stored = await db.user.findUnique({
        where: { id: user.id },
        select: { resetPin: true },
      });
      expect(stored?.resetPin).toBeTruthy();
      expect(stored?.resetPin).not.toBe(pin);
    });

    it('stop working after five wrong guesses', async () => {
      const user = await makePatient();
      const { auth, pin } = await requestCode(user.email);
      const wrong = pin === '111111' ? '222222' : '111111';
      for (let i = 0; i < 5; i++) {
        await expect(auth.verifyResetPin(user.email, wrong)).rejects.toThrow();
      }
      await expect(auth.verifyResetPin(user.email, pin)).rejects.toThrow();
    });

    it('change the password once and end old sessions', async () => {
      const user = await makePatient();
      const old = jwt.sign({ sub: user.id, iat: Math.floor(Date.now() / 1000) - 60 });
      const { auth, pin } = await requestCode(user.email);
      await auth.verifyResetPin(user.email, pin);
      await auth.resetPasswordWithPin(user.email, pin, 'a new password');
      expect(await auth.validateUser(user.email, 'a new password')).toBeTruthy();
      await expect(auth.resetPasswordWithPin(user.email, pin, 'again again')).rejects.toThrow();
      await api().get('/users/profile').set('Authorization', `Bearer ${old}`).expect(401);
    });
  });

  describe('patient records', () => {
    it('are closed to other patients', async () => {
      const [owner, stranger, doctor] = await Promise.all([makePatient(), makePatient(), makeDoctor()]);
      const { id } = await makeConsultation(owner, doctor);
      const profileId = owner.patientProfile!.id;
      const get = (path: string) => api().get(path).set(as(stranger));
      await get(`/monitoring/metrics/${owner.id}`).expect(403);
      await get(`/monitoring/patient/${owner.id}`).expect(403);
      await get(`/monitoring/risk-flags/${profileId}`).expect(403);
      await get(`/monitoring/doctor/${doctor.id}`).expect(403);
      await get('/monitoring/patients?query=Test').expect(403);
      await get(`/prescriptions/patient-history/${profileId}`).expect(403);
      await get(`/ai/briefing/${profileId}`).expect(403);
      await get(`/consultations/${id}`).expect(404);
    });

    it('are closed to doctors who are unverified or not treating them', async () => {
      const [patient, unverified, other] = await Promise.all([makePatient(), makeDoctor(false), makeDoctor()]);
      await api()
        .post('/monitoring/assign')
        .set(as(unverified))
        .send({ patientId: patient.id, doctorId: unverified.id })
        .expect(403);
      await api().get(`/monitoring/metrics/${patient.id}`).set(as(other)).expect(403);
    });

    it('stay open to the patient and the treating doctor', async () => {
      const [patient, doctor] = await Promise.all([makePatient(), makeDoctor()]);
      await makeConsultation(patient, doctor);
      await api().post('/monitoring/metric').set(as(patient)).send({ type: 'Heart rate', value: '72' }).expect(201);
      for (const user of [patient, doctor]) {
        const { body } = await api().get(`/monitoring/metrics/${patient.id}`).set(as(user)).expect(200);
        expect(body).toHaveLength(1);
      }
      const assigned = await api()
        .post('/monitoring/assign')
        .set(as(doctor))
        .send({ patientId: patient.id, doctorId: doctor.id })
        .expect(201);
      await api()
        .post('/monitoring/note')
        .set(as(doctor))
        .send({ assignmentId: assigned.body.id, content: 'Stable' })
        .expect(201);
      const list = await api().get(`/monitoring/doctor/${doctor.id}`).set(as(doctor)).expect(200);
      expect(list.body).toHaveLength(1);
      await api().get('/monitoring/follow-up').set(as(doctor)).expect(200);
    });
  });

  describe('prescriptions', () => {
    const medications = [{ name: 'Paracetamol', dosage: '500mg', frequency: 'Daily', duration: '3 days' }];

    it('can only be written by the treating doctor', async () => {
      const [patient, doctor, other] = await Promise.all([makePatient(), makeDoctor(), makeDoctor()]);
      await makeConsultation(patient, doctor);
      const write = (user: { id: string }) =>
        api().post('/prescriptions').set(as(user)).send({ patientUserId: patient.id, medications, instructions: '' });
      await write(patient).expect(403);
      await write(other).expect(403);
      await write(doctor).expect(201);
      const { body } = await api().get('/prescriptions/patient').set(as(patient)).expect(200);
      expect(body).toHaveLength(1);
    });

    it('are dispensed once, by the chosen pharmacy', async () => {
      const [patient, chosen, other] = await Promise.all([makePatient(), makePharmacy(), makePharmacy()]);
      const { id } = await db.prescription.create({
        data: {
          patientId: patient.patientProfile!.id,
          pharmacyId: chosen.pharmacyProfile!.id,
          medications,
          isStandalone: true,
        },
      });
      const dispense = (user: { id: string }) => api().post(`/prescriptions/${id}/dispense`).set(as(user));
      await dispense(other).expect(404);
      await dispense(patient).expect(403);
      await dispense(chosen).expect(201);
      await dispense(chosen).expect(404);
    });
  });

  describe('appointments and notifications', () => {
    it('cannot be changed by strangers', async () => {
      const [patient, stranger, doctor] = await Promise.all([makePatient(), makePatient(), makeDoctor()]);
      const { id } = await makeConsultation(patient, doctor);
      await api().post(`/scheduling/consultations/${id}/cancel`).set(as(stranger)).send({}).expect(404);
      await api().post(`/consultations/${id}/notes`).set(as(patient)).send({ content: 'x' }).expect(403);
      const note = await db.notification.create({ data: { userId: patient.id, title: 't', message: 'm' } });
      await api().delete(`/notifications/${note.id}`).set(as(stranger));
      expect(await db.notification.findUnique({ where: { id: note.id } })).toBeTruthy();
      await api().delete(`/notifications/${note.id}`).set(as(patient)).expect(200);
      expect(await db.notification.findUnique({ where: { id: note.id } })).toBeNull();
    });

    it('give a slot to one patient and only for verified doctors', async () => {
      const [a, b, doctor, unverified] = await Promise.all([makePatient(), makePatient(), makeDoctor(), makeDoctor(false)]);
      const slotFor = (d: typeof doctor) =>
        db.availabilitySlot.create({
          data: { doctorId: d.doctorProfile!.id, startTime: new Date(Date.now() + 1e7), endTime: new Date(Date.now() + 2e7) },
        });
      const slot = await slotFor(doctor);
      const book = (user: { id: string }, id: string) =>
        api().post(`/scheduling/book/${id}`).set(as(user)).send({ doctorId: doctor.doctorProfile!.id, patientNotes: '' });
      const statuses = (await Promise.all([book(a, slot.id), book(b, slot.id)])).map((r) => r.status);
      expect(statuses.sort()).toEqual([201, 409]);
      await book(a, (await slotFor(unverified)).id).expect(400);
    });
  });

  describe('health vault', () => {
    async function passportOf(patient: { id: string }) {
      const { body } = await api().get('/health-vault/passport-token').set(as(patient)).expect(200);
      return body.token as string;
    }

    it('does not accept a passport code as a login', async () => {
      const token = await passportOf(await makePatient());
      await api().get('/users/profile').set('Authorization', `Bearer ${token}`).expect(401);
    });

    it('opens a passport for a verified doctor only, and records it', async () => {
      const [patient, stranger, doctor, unverified] = await Promise.all([makePatient(), makePatient(), makeDoctor(), makeDoctor(false)]);
      const token = await passportOf(patient);
      const open = (user: { id: string }, code = token) => api().get(`/health-vault/passport/${code}`).set(as(user));
      await open(stranger).expect(403);
      await open(unverified).expect(403);
      await open(doctor, patient.id.slice(0, 6)).expect(403); // The guessable short ID
      await open(doctor).expect(200);
      const { body } = await api().get('/health-vault/scan-history').set(as(patient)).expect(200);
      expect(body).toHaveLength(1);
    });

    it('keeps documents private and medicine photos public', async () => {
      const [patient, stranger, doctor, store] = await Promise.all([makePatient(), makePatient(), makeDoctor(), makePharmacy()]);
      const scan = makeFile('png');
      const record = await db.healthRecord.create({
        data: { patientId: patient.patientProfile!.id, title: 'X-ray', fileUrl: `/uploads/${scan}` },
      });
      await api().get(`/uploads/${scan}`).expect(404);
      const open = (user: { id: string }) => api().get(`/health-vault/files/${record.id}`).set(as(user));
      await open(stranger).expect(403);
      await open(doctor).expect(403);
      await open(patient).expect(200);
      await api().get(`/health-vault/passport/${await passportOf(patient)}`).set(as(doctor)).expect(200);
      await open(doctor).expect(200);

      const photo = makeFile('png');
      await db.medicine.create({
        data: { pharmacyId: store.pharmacyProfile!.id, name: 'Aspirin', price: 5, imageUrl: `/uploads/${photo}` },
      });
      await api().get(`/uploads/${photo}`).expect(200);
      await api().get('/uploads/..%2fpackage.json').expect(404);
    });

    it('accepts a document and refuses a web page dressed up as one', async () => {
      const patient = await makePatient();
      const upload = (filename: string, contentType: string) =>
        api()
          .post('/health-vault/upload')
          .set(as(patient))
          .field('title', 'Lab result')
          .field('category', 'LAB_RESULT')
          .attach('file', Buffer.from('<script></script>'), { filename, contentType });
      await upload('page.html', 'image/png').expect(400);
      const { body } = await upload('scan.png', 'image/png').expect(201);
      files.push(body.fileUrl.split('/').pop());
    });

    it('encrypts notes in the database', async () => {
      const patient = await makePatient();
      const { body } = await api()
        .post('/health-vault/record')
        .set(as(patient))
        .send({ title: 'Note', category: 'GENERAL', content: 'Allergic to penicillin' })
        .expect(201);
      const stored = await db.healthRecord.findUnique({ where: { id: body.id } });
      expect(stored?.content).toMatch(/^v2:/);
      const vault = await api().get('/health-vault').set(as(patient)).expect(200);
      expect(vault.body.healthRecords[0].content).toBe('Allergic to penicillin');
    });
  });

  describe('video calls', () => {
    const connect = (user: { id: string }) =>
      new Promise<Socket>((resolve, reject) => {
        const socket = io(url, { auth: { token: tokenFor(user.id) }, transports: ['websocket'], forceNew: true });
        sockets.push(socket);
        socket.on('connect', () => resolve(socket));
        socket.on('connect_error', reject);
      });
    const next = <T>(socket: Socket, event: string) =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`No ${event}`)), 4000);
        socket.once(event, (data: T) => {
          clearTimeout(timer);
          resolve(data);
        });
      });
    const pause = (ms = 400) => new Promise((r) => setTimeout(r, ms));

    it('connect the two people and keep a stranger out', async () => {
      const [patient, doctor, stranger] = await Promise.all([makePatient(), makeDoctor(), makePatient()]);
      const [p, d, s] = await Promise.all([connect(patient), connect(doctor), connect(stranger)]);
      const online = next(p, 'doctor-online');
      d.emit('register', { userId: doctor.id, role: 'DOCTOR' });
      await online;

      const ringing = next<{ callerSocketId: string; patientName: string }>(d, 'incoming-call');
      p.emit('call-user', { doctorId: doctor.id, patientId: stranger.id, patientName: 'Somebody Else' });
      const call = await ringing;
      expect(call.patientName).toBe('Test Person');

      const accepted = next<{ roomId: string }>(p, 'call-accepted');
      d.emit('accept-call', { callerSocketId: call.callerSocketId });
      const { roomId } = await accepted;

      const heard: string[] = [];
      s.on('offer', () => heard.push('offer'));
      s.emit('join-room', roomId);
      await pause();
      d.emit('join-room', roomId);
      await pause();
      const joined = next(d, 'user-connected');
      p.emit('join-room', roomId);
      await joined;
      const offered = next(p, 'offer');
      d.emit('offer', { roomId, offer: { sdp: 'test' } });
      await offered;
      await pause(200);
      expect(heard).toEqual([]);

      // The doctor's notes page finds the consultation by its room.
      await api().post(`/consultations/${roomId}/notes`).set(as(doctor)).send({ content: 'Rest' }).expect(201);
    });
  });

  it('slows down password guessing', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const reply = await api().post('/auth/login').send({ email: 'nobody@example.test', password: `guess ${i}` });
      statuses.push(reply.status);
    }
    expect(statuses).toContain(429);
  });
});
