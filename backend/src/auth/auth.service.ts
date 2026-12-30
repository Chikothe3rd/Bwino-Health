import { Injectable, Logger, UnauthorizedException, InternalServerErrorException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import * as nodemailer from 'nodemailer';
import { NotificationsService } from '../notifications/notifications.service';
import { RegisterDto } from './dto/auth.dto';

const PIN_VALID_MINUTES = 15;
const MAX_PIN_ATTEMPTS = 5;
// Compared when the email is unknown, so both cases take the same time.
const UNKNOWN_USER_HASH = bcrypt.hashSync(crypto.randomUUID(), 10);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private transporter: nodemailer.Transporter;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private notificationsService: NotificationsService,
  ) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS,
      },
    });
  }

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      omit: { password: false },
      include: {
        doctorProfile: true,
        patientProfile: true,
        pharmacyProfile: true,
      }
    });
    const matches = await bcrypt.compare(
      pass,
      user?.password ?? UNKNOWN_USER_HASH,
    );
    if (!user || !matches) return null;
    const { password: _password, ...result } = user;
    return result;
  }

  async login(user: any) {
    // Block suspended/deactivated users
    if (user.status === 'SUSPENDED') {
      throw new UnauthorizedException('Your account has been suspended. Please contact an administrator.');
    }
    if (user.status === 'DEACTIVATED') {
      throw new UnauthorizedException('Your account has been deactivated.');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    
    // Fetch the correct name based on role
    let name = user.email.split('@')[0];
    if (user.role === 'DOCTOR' && user.doctorProfile) {
      name = `Dr. ${user.doctorProfile.firstName} ${user.doctorProfile.lastName}`;
    } else if (user.role === 'PATIENT' && user.patientProfile) {
      name = `${user.patientProfile.firstName} ${user.patientProfile.lastName}`;
    } else if (user.role === 'PHARMACY' && user.pharmacyProfile) {
      name = user.pharmacyProfile.name;
    } else if (user.role === 'ADMIN') {
      name = 'Administrator';
    }

    // Send welcome notification (async)
    const isNewUser = user.createdAt && (Date.now() - new Date(user.createdAt).getTime() < 60000);
    let welcomeTitle = isNewUser ? 'Welcome to Bwino Health!' : 'Welcome Back!';
    let welcomeMsg = `Hello ${name}, we're glad to see you again.`;
    
    if (user.role === 'DOCTOR') {
      welcomeMsg = isNewUser
        ? `Welcome Dr. ${name}! Please complete your professional profile to start consulting.`
        : `Welcome back, Dr. ${name}. Your patients are waiting for your expert care.`;
    } else if (user.role === 'PHARMACY') {
      welcomeMsg = isNewUser
        ? `Welcome to Bwino Health, ${name}! Please complete your pharmacy profile and add your first medicines.`
        : `Hello ${name} Pharmacy! Ready to serve your community's health needs?`;
    } else {
      welcomeMsg = isNewUser
        ? `Hi ${name}, welcome to your health companion! Complete your profile to get started.`
        : `Hi ${name}, welcome back to your health companion. How are you feeling today?`;
    }

    this.notificationsService?.send(
      user.id, 
      welcomeTitle, 
      welcomeMsg, 
      'WELCOME'
    ).catch(() => {});

    let firstName = '';
    let lastName = '';
    if (user.role === 'DOCTOR' && user.doctorProfile) {
      firstName = user.doctorProfile.firstName;
      lastName = user.doctorProfile.lastName;
    } else if (user.role === 'PATIENT' && user.patientProfile) {
      firstName = user.patientProfile.firstName;
      lastName = user.patientProfile.lastName;
    }

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: name,
        firstName,
        lastName,
        phoneNumber: user.phoneNumber,
        language: user.language as any
      }
    };
  }

  async register(data: RegisterDto) {
    const hashedPassword = await bcrypt.hash(data.password, 10);
    try {
      const user = await this.prisma.user.create({
        data: {
          email: data.email,
          phoneNumber: data.phoneNumber || null,
          password: hashedPassword,
          role: data.role || 'PATIENT',
          ...(data.role === 'DOCTOR' ? {
            doctorProfile: {
              create: {
                firstName: data.firstName || '',
                lastName: data.lastName || '',
                gender: data.gender || null,
                age: data.age ? parseInt(data.age) : null,
                specialization: data.specialization || 'General Practice',
                credentials: data.credentials || '',
                university: data.university || null,
                experience: data.experience || null,
              }
            }
          } : data.role === 'PHARMACY' ? {
            pharmacyProfile: {
              create: {
                name: data.businessName || data.firstName || 'Unnamed Pharmacy',
                address: data.address || null,
                phoneNumber: data.phoneNumber || null,
                operatingHours: '08:00 - 20:00',
                // An administrator verifies pharmacies, as with doctors.
                isVerified: false,
              }
            }
          } : {
            patientProfile: {
              create: {
                firstName: data.firstName || '',
                lastName: data.lastName || '',
                gender: data.gender || null,
                ageGroup: data.ageGroup || null,
                location: data.location || null,
              }
            }
          }),
        },
        include: {
          doctorProfile: true,
          patientProfile: true,
          pharmacyProfile: true,
        }
      });
      return this.login(user);
    } catch (error) {
      if (error.code === 'P2002') {
        throw new ConflictException('An account with this email or phone number already exists.');
      }
      console.error('Registration Error:', error);
      throw new InternalServerErrorException('An unexpected error occurred during registration.');
    }
  }

  private hashPin(pin: string) {
    return crypto
      .createHmac('sha256', process.env.JWT_SECRET!)
      .update(pin)
      .digest('hex');
  }

  async forgotPassword(email: string) {
    const reply = {
      message:
        'If an account with that email exists, we have sent a reset code.',
    };
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return reply;

    const pin = crypto.randomInt(100_000, 1_000_000).toString();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetPin: this.hashPin(pin),
        resetPinAttempts: 0,
        resetPinExpiry: new Date(Date.now() + PIN_VALID_MINUTES * 60_000),
      },
    });

    // Not awaited: a slower reply would reveal that the account exists.
    this.sendPin(user.email, pin).catch((err: Error) =>
      this.logger.error(`Could not send a reset code: ${err.message}`),
    );
    return reply;
  }

  private async sendPin(email: string, pin: string) {
    await this.transporter.sendMail({
      from: `Bwino Health <${process.env.GMAIL_FROM || process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Bwino Health - Password Reset PIN',
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee;">
          <h2 style="color: #16a34a;">Bwino Health</h2>
          <h3>Password Reset Request</h3>
          <p>Your 6-digit verification code is:</p>
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 5px; padding: 20px; background: #f8fafc; text-align: center; border-radius: 8px;">
            ${pin}
          </div>
          <p>This code will expire in ${PIN_VALID_MINUTES} minutes.</p>
          <p>If you didn't request this, please ignore this email.</p>
        </div>
      `,
    });
  }

  /** Counts the attempt before checking it, so parallel guesses can't race. */
  private async checkPin(email: string, pin: string) {
    const invalid = new BadRequestException('Invalid or expired reset PIN.');
    const counted = await this.prisma.user.updateMany({
      where: {
        email,
        resetPin: { not: null },
        resetPinExpiry: { gt: new Date() },
        resetPinAttempts: { lt: MAX_PIN_ATTEMPTS },
      },
      data: { resetPinAttempts: { increment: 1 } },
    });
    if (counted.count !== 1) throw invalid;

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, resetPin: true },
    });
    const expected = Buffer.from(user?.resetPin ?? '');
    const given = Buffer.from(this.hashPin(pin));
    if (
      !user ||
      expected.length !== given.length ||
      !crypto.timingSafeEqual(expected, given)
    ) {
      throw invalid;
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { resetPinAttempts: 0 },
    });
    return user.id;
  }

  async verifyResetPin(email: string, pin: string) {
    await this.checkPin(email, pin);
    return { message: 'PIN verified successfully.', success: true };
  }

  async resetPasswordWithPin(email: string, pin: string, newPass: string) {
    const id = await this.checkPin(email, pin);
    await this.prisma.user.update({
      where: { id },
      data: {
        password: await bcrypt.hash(newPass, 10),
        passwordChangedAt: new Date(), // Signs out every existing session.
        resetPin: null,
        resetPinExpiry: null,
      },
    });
    return { message: 'Password reset successfully.' };
  }

  async deleteAccount(userId: string) {
    try {
      await this.prisma.user.delete({
        where: { id: userId },
      });
      return { message: 'Account deleted successfully.' };
    } catch (error) {
      console.error('Account Deletion Error:', error);
      throw new InternalServerErrorException('Failed to delete account.');
    }
  }
}
