import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { JwtService } from '@nestjs/jwt';
import { AuditService } from '../audit/audit.service';
import { AccessService } from '../access/access.service';
import * as crypto from 'crypto';
import { basename } from 'path';

@Injectable()
export class HealthVaultService {
  private readonly key = this.deriveKey(process.env.ENCRYPTION_KEY!);
  private readonly legacyKey = process.env.ENCRYPTION_LEGACY_KEY
    ? this.deriveKey(process.env.ENCRYPTION_LEGACY_KEY)
    : null;

  constructor(
    private prisma: PrismaService,
    private ai: AiService,
    private jwtService: JwtService,
    private audit: AuditService,
    private access: AccessService,
  ) {}

  private deriveKey(secret: string) {
    const salt = process.env.ENCRYPTION_SALT || 'bwino-health-default-salt';
    return crypto.scryptSync(secret, salt, 32);
  }

  /** AES-256-GCM: a changed record fails to open instead of reading wrong. */
  private encrypt(text: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return ['v2', iv, cipher.getAuthTag(), body]
      .map((part) => (typeof part === 'string' ? part : part.toString('hex')))
      .join(':');
  }

  private decrypt(text: string): string {
    if (text.startsWith('v2:')) {
      const [iv, tag, body] = text
        .split(':')
        .slice(1)
        .map((part) => Buffer.from(part, 'hex'));
      const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv, {
        authTagLength: 16,
      });
      decipher.setAuthTag(tag);
      return decipher.update(body, undefined, 'utf8') + decipher.final('utf8');
    }

    // Records saved before v2 used AES-256-CBC as "iv:text".
    const [iv, body] = text.split(':');
    if (!/^[0-9a-f]{32}$/.test(iv) || !body) return text;
    const decipher = crypto.createDecipheriv(
      'aes-256-cbc',
      this.legacyKey ?? this.key,
      Buffer.from(iv, 'hex'),
    );
    return decipher.update(body, 'hex', 'utf8') + decipher.final('utf8');
  }

  private readContent(text: string | null) {
    if (!text) return null;
    try {
      return this.decrypt(text);
    } catch {
      return 'This record could not be opened. Please contact support.';
    }
  }

  async addRecord(userId: string, data: { title: string; category: string; content?: string; fileUrl?: string }) {
    const patient = await this.prisma.patientProfile.findUnique({ where: { userId } });
    if (!patient) throw new NotFoundException('Patient profile not found');

    const encryptedContent = data.content ? this.encrypt(data.content) : null;

    return this.prisma.healthRecord.create({
      data: {
        patientId: patient.id,
        title: data.title,
        category: data.category,
        content: encryptedContent,
        fileUrl: data.fileUrl,
        isEncrypted: true
      }
    });
  }

  async getVault(userId: string) {
    const patient = await this.prisma.patientProfile.findUnique({ 
      where: { userId },
      include: { 
        healthRecords: true, 
        consultations: { 
          include: { 
            doctor: true, 
            medicalNotes: true 
          },
          orderBy: { createdAt: 'desc' }
        },
        user: true 
      }
    });
    if (!patient) throw new NotFoundException('Patient profile not found');

    // Decrypt content for patient's view
    patient.healthRecords = patient.healthRecords.map(record => ({
      ...record,
      content: this.readContent(record.content)
    }));

    return patient;
  }

  async generateAiSummary(userId: string) {
    const vault = await this.getVault(userId);
    const recordsText = vault.healthRecords
      .map(r => `${r.category} (${new Date(r.createdAt).toLocaleDateString()}): ${r.title} - ${r.content || 'File attached'}`)
      .join('\n');
    
    const consultationHistory = vault.consultations
      .map(c => `Consultation with Dr. ${c.doctor.firstName} on ${new Date(c.createdAt).toLocaleDateString()}: ${c.medicalNotes?.content || 'No notes'}`)
      .join('\n');

    const prompt = `
      Summarize the following patient medical history for a doctor's quick review.
      Focus on clinical facts, chronic conditions, and recent health trends.
      
      RECORD HISTORY:
      ${recordsText}
      
      CONSULTATION HISTORY:
      ${consultationHistory}
    `;

    const { response } = await this.ai.generateResponse(prompt, 'ENGLISH');
    return response;
  }

  async generatePassportToken(userId: string) {
    const payload = { sub: userId, type: 'HEALTH_PASSPORT' };
    return {
      token: this.jwtService.sign(payload, { expiresIn: '10m' }) // Passport tokens should be short-lived
    };
  }

  /**
   * A doctor can open a passport with the code the patient shows them. The
   * short health ID is easy to guess, so it only works for their own patients.
   */
  private async resolvePassport(doctorUserId: string, token: string) {
    const shortId = token
      .trim()
      .toUpperCase()
      .match(/^(?:BWH-)?([0-9A-F]{6})$/);
    if (shortId) {
      const matches = await this.prisma.patientProfile.findMany({
        where: { userId: { startsWith: shortId[1].toLowerCase() } },
        select: { id: true, userId: true },
        take: 2,
      });
      if (matches.length !== 1) {
        throw new NotFoundException('No patient found with this health ID.');
      }
      await this.access.requirePatientAccess(doctorUserId, {
        id: matches[0].id,
      });
      return matches[0].userId;
    }

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        type?: string;
      }>(token.trim());
      if (payload.type === 'HEALTH_PASSPORT') return payload.sub;
    } catch {
      // Falls through to the same reply as a token of the wrong kind.
    }
    throw new UnauthorizedException('Invalid or expired passport token');
  }

  async getPassportData(doctorUserId: string, token: string) {
    const doctor = await this.access.requireVerifiedDoctor(doctorUserId);
    const userId = await this.resolvePassport(doctorUserId, token);
    const viewerName = `Dr. ${doctor.firstName} ${doctor.lastName}`.trim();
    const vault = await this.getVault(userId);

    // Logged before anything is shown, so no view goes unrecorded.
    await this.prisma.passportScan.create({
      data: { userId, viewerId: doctorUserId, viewerName },
    });
    await this.audit.log(
      doctorUserId,
      'HEALTH_PASSPORT_VIEWED',
      'PatientProfile',
      vault.id,
      { viewerName },
    );

    return {
      patient: {
        firstName: vault.firstName,
        lastName: vault.lastName,
        gender: vault.gender,
        ageGroup: vault.ageGroup,
      },
      summary: await this.generateAiSummary(userId),
      records: vault.healthRecords,
      consultations: vault.consultations.map((c) => ({
        date: c.createdAt,
        doctor: `Dr. ${c.doctor.firstName} ${c.doctor.lastName}`,
        notes: c.medicalNotes?.content,
      })),
    };
  }

  /** The file name of a record's document, if this user may open it. */
  async getFileName(userId: string, recordId: string) {
    const record = await this.prisma.healthRecord.findUnique({
      where: { id: recordId },
      include: { patient: { select: { userId: true } } },
    });
    if (!record?.fileUrl) throw new NotFoundException('File not found.');
    if (
      !(await this.access.hasRecentPassportScan(userId, record.patient.userId))
    ) {
      await this.access.requirePatientAccess(userId, { id: record.patientId });
    }
    return basename(record.fileUrl);
  }

  async getPassportScanHistory(userId: string) {
    return this.prisma.passportScan.findMany({
      where: { userId },
      orderBy: { scannedAt: 'desc' },
      take: 20
    });
  }
}
