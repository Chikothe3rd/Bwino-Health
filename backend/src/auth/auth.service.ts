import { Injectable, UnauthorizedException, InternalServerErrorException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import * as nodemailer from 'nodemailer';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AuthService {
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
      include: {
        doctorProfile: true,
        patientProfile: true,
        pharmacyProfile: true,
      }
    });
    if (user && await bcrypt.compare(pass, user.password)) {
      const { password, ...result } = user;
      return result;
    }
    return null;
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

  async register(data: any) {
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
                firstName: data.firstName,
                lastName: data.lastName,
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
                isVerified: true,
              }
            }
          } : {
            patientProfile: {
              create: {
                firstName: data.firstName,
                lastName: data.lastName,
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

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      return { message: 'If an account with that email exists, we have generated a reset PIN.' };
    }

    // Generate 6-digit PIN
    const resetPin = Math.floor(100000 + Math.random() * 900000).toString();
    const resetPinExpiry = new Date(Date.now() + 3600000); // 1 hour expiry

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetPin,
        resetPinExpiry,
      },
    });

    try {
      await this.transporter.sendMail({
        from: `Bwino Health <${process.env.GMAIL_USER}>`,
        to: email,
        subject: 'Bwino Health - Password Reset PIN',
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee;">
            <h2 style="color: #16a34a;">Bwino Health</h2>
            <h3>Password Reset Request</h3>
            <p>Your 6-digit verification code is:</p>
            <div style="font-size: 32px; font-weight: bold; letter-spacing: 5px; padding: 20px; background: #f8fafc; text-align: center; border-radius: 8px;">
              ${resetPin}
            </div>
            <p>This code will expire in 1 hour.</p>
            <p>If you didn't request this, please ignore this email.</p>
          </div>
        `,
      });
      console.log(`✅ Reset PIN sent to ${email}`);
    } catch (err: any) {
      console.error('Error sending reset PIN via Nodemailer:', err);
      if (err.response) {
        console.error('Nodemailer Error Response:', err.response);
      }
      // Fallback for development: log to console
      console.log(`\n🔑 PIN for ${email}: ${resetPin}\n`);
    }

    return { 
      message: 'If an account with that email exists, we have generated a reset PIN.',
      ...(process.env.NODE_ENV !== 'production' ? { debug_pin: resetPin } : {})
    };
  }

  async verifyResetPin(email: string, pin: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // @ts-ignore
    if (!user || user.resetPin !== pin || user.resetPinExpiry < new Date()) {
      throw new BadRequestException('Invalid or expired reset PIN.');
    }
    return { message: 'PIN verified successfully.', success: true };
  }

  async resetPasswordWithPin(email: string, pin: string, newPass: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // @ts-ignore
    if (!user || user.resetPin !== pin || user.resetPinExpiry < new Date()) {
      throw new BadRequestException('Invalid or expired reset PIN.');
    }

    const hashedPassword = await bcrypt.hash(newPass, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetPin: null,
        resetPinExpiry: null,
      },
    });

    return { message: 'Password reset successfully.' };
  }

  async resetPassword(token: string, email: string, newPass: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.resetToken || !user.resetTokenExpiry) {
      throw new UnauthorizedException('Invalid or expired password reset token.');
    }

    if (new Date() > user.resetTokenExpiry) {
      throw new UnauthorizedException('Password reset token has expired.');
    }

    const isValid = await bcrypt.compare(token, user.resetToken);
    if (!isValid) {
      throw new UnauthorizedException('Password reset token is invalid.');
    }

    const hashedPassword = await bcrypt.hash(newPass, 10);
    
    // Clear the token and update password
    await this.prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword, resetToken: null, resetTokenExpiry: null }
    });

    return { message: 'Password has been successfully updated.' };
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

  async adminResetPasswordDirect(email: string, newPass: string) {
    if (!newPass || newPass.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters long.');
    }
    const user = await this.prisma.user.findUnique({
      where: { email },
    });
    if (!user || user.role !== 'ADMIN') {
      throw new BadRequestException('Invalid administrator email.');
    }

    const hashedPassword = await bcrypt.hash(newPass, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword }
    });

    return { message: 'Admin password has been reset successfully.' };
  }
}
