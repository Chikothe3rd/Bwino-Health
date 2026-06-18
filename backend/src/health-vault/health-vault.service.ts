import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { JwtService } from '@nestjs/jwt';
import { AuditService } from '../audit/audit.service';
import * as crypto from 'crypto';

@Injectable()
export class HealthVaultService {
  private readonly algorithm = 'aes-256-cbc';
  private readonly key: Buffer;

  constructor(
    private prisma: PrismaService,
    private ai: AiService,
    private jwtService: JwtService,
    private audit: AuditService
  ) {
    // Generate a fixed key from environment or fallback (production MUST use a secure 32-byte env var)
    const secret = process.env.ENCRYPTION_KEY || 'bwino-health-master-secret-key-32';
    this.key = crypto.scryptSync(secret, process.env.ENCRYPTION_SALT || 'bwino-health-default-salt', 32);
  }

  private encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return `${iv.toString('hex')}:${encrypted}`;
  }

  private decrypt(text: string): string {
    const [ivHex, encryptedText] = text.split(':');
    if (!ivHex || !encryptedText) return text; // Fallback for unencrypted old data if any
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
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
      content: record.content ? this.decrypt(record.content) : null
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

  async getPassportData(token: string, viewerId?: string, viewerName?: string) {
    try {
      let userId: string;
      const healthIdMatch = token.trim().toUpperCase().match(/^(?:BWH-)?([0-9A-F]{6})$/);
      if (healthIdMatch) {
        const partialId = healthIdMatch[1].toLowerCase();
        const matchedUsers = await this.prisma.user.findMany({
          where: {
            id: {
              startsWith: partialId
            }
          }
        });
        if (matchedUsers.length === 0) {
          throw new NotFoundException('Patient with this Bwino Health ID not found');
        }
        userId = matchedUsers[0].id;
      } else {
        const payload = this.jwtService.verify(token);
        if (payload.type !== 'HEALTH_PASSPORT') throw new UnauthorizedException('Invalid token type');
        userId = payload.sub;
      }
      const vault = await this.getVault(userId);
      const summary = await this.generateAiSummary(userId);
      
      // Log the scan for audit trail
      await this.prisma.passportScan.create({
        data: {
          userId,
          viewerId,
          viewerName: viewerName || 'Authorized Medical Professional',
        }
      });

      if (viewerId) {
        await this.audit.log(viewerId, 'HEALTH_PASSPORT_VIEWED', 'PatientProfile', vault.id, { viewerName });
      }

      return {
        patient: {
          firstName: vault.firstName,
          lastName: vault.lastName,
          gender: vault.gender,
          ageGroup: vault.ageGroup
        },
        summary,
        records: vault.healthRecords,
        consultations: vault.consultations.map(c => ({
          date: c.createdAt,
          doctor: `Dr. ${c.doctor.firstName} ${c.doctor.lastName}`,
          notes: c.medicalNotes?.content
        }))
      };
    } catch (e) {
      throw new UnauthorizedException('Invalid or expired passport token');
    }
  }

  async getPassportScanHistory(userId: string) {
    return this.prisma.passportScan.findMany({
      where: { userId },
      orderBy: { scannedAt: 'desc' },
      take: 20
    });
  }
}
