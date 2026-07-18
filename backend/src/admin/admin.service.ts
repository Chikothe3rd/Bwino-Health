import { Injectable, NotFoundException, ConflictException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ─── Dashboard ───────────────────────────────────────────────
  async getDashboard() {
    const [
      totalUsers,
      usersByRole,
      totalConsultations,
      activeConsultations,
      totalOrders,
      totalAiQueries,
      recentLogs,
      userGrowth,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.groupBy({ by: ['role'], _count: true }),
      this.prisma.consultation.count(),
      this.prisma.consultation.count({ where: { status: 'IN_PROGRESS' } }),
      this.prisma.order.count(),
      this.prisma.aILog.count(),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
      this.getMonthlyUserGrowth(),
    ]);

    const roleMap: Record<string, number> = {};
    for (const r of usersByRole) {
      roleMap[r.role] = r._count;
    }

    return {
      totalUsers,
      usersByRole: roleMap,
      totalConsultations,
      activeConsultations,
      totalOrders,
      totalAiQueries,
      recentLogs,
      userGrowth,
    };
  }

  private async getMonthlyUserGrowth() {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const users = await this.prisma.user.findMany({
      where: { createdAt: { gte: sixMonthsAgo } },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    const months: Record<string, number> = {};
    for (const u of users) {
      const key = `${u.createdAt.getFullYear()}-${String(u.createdAt.getMonth() + 1).padStart(2, '0')}`;
      months[key] = (months[key] || 0) + 1;
    }

    return Object.entries(months).map(([month, count]) => ({ month, count }));
  }

  // ─── User Management ────────────────────────────────────────
  async getUsers(query: { page?: string; limit?: string; role?: string; status?: string; search?: string }) {
    const page = parseInt(query.page || '1');
    const limit = parseInt(query.limit || '20');
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { email: { contains: query.search, mode: 'insensitive' } },
        { patientProfile: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { patientProfile: { lastName: { contains: query.search, mode: 'insensitive' } } },
        { doctorProfile: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { doctorProfile: { lastName: { contains: query.search, mode: 'insensitive' } } },
        { pharmacyProfile: { name: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          phoneNumber: true,
          role: true,
          status: true,
          language: true,
          createdAt: true,
          updatedAt: true,
          patientProfile: { select: { id: true, firstName: true, lastName: true, location: true, profilePicture: true } },
          doctorProfile: { select: { id: true, firstName: true, lastName: true, specialization: true, isVerified: true, rating: true, profilePicture: true } },
          pharmacyProfile: { select: { id: true, name: true, address: true, isVerified: true, rating: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { users, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getUserById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        patientProfile: true,
        doctorProfile: true,
        pharmacyProfile: true,
        notifications: { take: 10, orderBy: { createdAt: 'desc' } },
      },
    });

    if (!user) throw new NotFoundException('User not found');

    const { password, ...safeUser } = user;
    return safeUser;
  }

  async createUser(data: any, adminId: string) {
    const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new ConflictException('A user with this email already exists.');

    const hashedPassword = await bcrypt.hash(data.password, 10);

    try {
      const user = await this.prisma.user.create({
        data: {
          email: data.email,
          phoneNumber: data.phoneNumber || null,
          password: hashedPassword,
          role: data.role,
          status: 'ACTIVE',
          ...(data.role === 'DOCTOR' ? {
            doctorProfile: {
              create: {
                firstName: data.firstName || '',
                lastName: data.lastName || '',
                specialization: data.specialization || 'General Practice',
                credentials: '',
              },
            },
          } : data.role === 'PHARMACY' ? {
            pharmacyProfile: {
              create: {
                name: data.businessName || data.firstName || 'Unnamed Pharmacy',
                address: null,
                isVerified: true,
              },
            },
          } : data.role === 'PATIENT' ? {
            patientProfile: {
              create: {
                firstName: data.firstName || '',
                lastName: data.lastName || '',
              },
            },
          } : {}),
        },
        select: { id: true, email: true, role: true, status: true, createdAt: true },
      });

      await this.audit.log(adminId, 'USER_CREATED', 'User', user.id, { email: data.email, role: data.role });
      return user;
    } catch (error) {
      if (error.code === 'P2002') throw new ConflictException('Duplicate email or phone number.');
      throw new InternalServerErrorException('Failed to create user.');
    }
  }

  async updateUserRole(id: string, role: string, adminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    const oldRole = user.role;
    const updated = await this.prisma.user.update({
      where: { id },
      data: { role: role as any },
      select: { id: true, email: true, role: true },
    });

    await this.audit.log(adminId, 'ROLE_CHANGED', 'User', id, { oldRole, newRole: role });
    return updated;
  }

  async updateUserStatus(id: string, status: string, adminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    const oldStatus = user.status;
    const updated = await this.prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, email: true, status: true },
    });

    await this.audit.log(adminId, 'STATUS_CHANGED', 'User', id, { oldStatus, newStatus: status });
    return updated;
  }

  async toggleUserVerification(id: string, isVerified: boolean, adminId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { doctorProfile: true, pharmacyProfile: true },
    });

    if (!user) throw new NotFoundException('User not found');

    if (user.role === 'DOCTOR' && user.doctorProfile) {
      const updated = await this.prisma.doctorProfile.update({
        where: { userId: id },
        data: { isVerified },
      });
      await this.audit.log(adminId, isVerified ? 'DOCTOR_VERIFIED' : 'DOCTOR_UNVERIFIED', 'DoctorProfile', updated.id, { email: user.email });
      return { message: `Doctor ${isVerified ? 'verified' : 'unverified'} successfully.` };
    }

    if (user.role === 'PHARMACY' && user.pharmacyProfile) {
      const updated = await this.prisma.pharmacyProfile.update({
        where: { userId: id },
        data: { isVerified },
      });
      await this.audit.log(adminId, isVerified ? 'PHARMACY_VERIFIED' : 'PHARMACY_UNVERIFIED', 'PharmacyProfile', updated.id, { email: user.email });
      return { message: `Pharmacy ${isVerified ? 'verified' : 'unverified'} successfully.` };
    }

    throw new ConflictException('User does not have a doctor or pharmacy profile to verify.');
  }

  async deleteUser(id: string, adminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    await this.prisma.user.delete({ where: { id } });
    await this.audit.log(adminId, 'USER_DELETED', 'User', id, { email: user.email, role: user.role });
    return { message: 'User deleted successfully.' };
  }

  // ─── Audit Logs ─────────────────────────────────────────────
  async getAuditLogs(query: { page?: string; limit?: string; action?: string; entityType?: string; userId?: string; startDate?: string; endDate?: string }) {
    const page = parseInt(query.page || '1');
    const limit = parseInt(query.limit || '30');
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.action) where.action = query.action;
    if (query.entityType) where.entityType = query.entityType;
    if (query.userId) where.userId = query.userId;
    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) where.createdAt.gte = new Date(query.startDate);
      if (query.endDate) where.createdAt.lte = new Date(query.endDate);
    }

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { logs, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // ─── System Settings ───────────────────────────────────────
  async getSystemSettings() {
    const settings = await this.prisma.systemSetting.findMany({
      orderBy: { category: 'asc' },
    });

    const grouped: Record<string, any[]> = {};
    for (const s of settings) {
      if (!grouped[s.category]) grouped[s.category] = [];
      grouped[s.category].push(s);
    }

    return grouped;
  }

  async updateSystemSettings(settings: { key: string; value: string }[], adminId: string) {
    const results: any[] = [];
    for (const s of settings) {
      const updated = await this.prisma.systemSetting.upsert({
        where: { key: s.key },
        update: { value: s.value, updatedBy: adminId },
        create: { key: s.key, value: s.value, updatedBy: adminId },
      });
      results.push(updated);
    }

    await this.audit.log(adminId, 'SETTINGS_UPDATED', 'SystemSetting', 'bulk', { count: settings.length, keys: settings.map(s => s.key) });
    return results;
  }

  // ─── Health Content ─────────────────────────────────────────
  async getHealthContent(page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.prisma.healthContent.findMany({ skip, take: limit, orderBy: { title: 'asc' } }),
      this.prisma.healthContent.count(),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async createHealthContent(data: { title: string; content: string }, adminId: string) {
    const item = await this.prisma.healthContent.create({
      data: { title: data.title, content: data.content, embedding: [] },
    });

    await this.audit.log(adminId, 'CONTENT_CREATED', 'HealthContent', item.id, { title: data.title });
    return item;
  }

  async updateHealthContent(id: string, data: { title?: string; content?: string }, adminId: string) {
    const existing = await this.prisma.healthContent.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Health content not found');

    const updated = await this.prisma.healthContent.update({
      where: { id },
      data: { ...(data.title && { title: data.title }), ...(data.content && { content: data.content }) },
    });

    await this.audit.log(adminId, 'CONTENT_UPDATED', 'HealthContent', id, { title: data.title });
    return updated;
  }

  async deleteHealthContent(id: string, adminId: string) {
    const existing = await this.prisma.healthContent.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Health content not found');

    await this.prisma.healthContent.delete({ where: { id } });
    await this.audit.log(adminId, 'CONTENT_DELETED', 'HealthContent', id, { title: existing.title });
    return { message: 'Health content deleted successfully.' };
  }

  // ─── Analytics ──────────────────────────────────────────────
  async getAnalytics() {
    const now = new Date();
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(now.getMonth() - 6);

    const [
      consultationsByMonth,
      ordersByMonth,
      aiUsageByMonth,
      doctorStats,
      pharmacyStats,
    ] = await Promise.all([
      this.getMonthlyGrouping('consultation', sixMonthsAgo),
      this.getMonthlyGrouping('order', sixMonthsAgo),
      this.getMonthlyGrouping('aILog', sixMonthsAgo),
      this.getDoctorAnalytics(),
      this.getPharmacyAnalytics(),
    ]);

    return {
      consultationsByMonth,
      ordersByMonth,
      aiUsageByMonth,
      doctorStats,
      pharmacyStats,
    };
  }

  private async getMonthlyGrouping(model: string, since: Date) {
    const records = await (this.prisma as any)[model].findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    const months: Record<string, number> = {};
    for (const r of records) {
      const key = `${r.createdAt.getFullYear()}-${String(r.createdAt.getMonth() + 1).padStart(2, '0')}`;
      months[key] = (months[key] || 0) + 1;
    }

    return Object.entries(months).map(([month, count]) => ({ month, count }));
  }

  private async getDoctorAnalytics() {
    const doctors = await this.prisma.doctorProfile.findMany({
      select: { id: true, firstName: true, lastName: true, rating: true, reviewCount: true, specialization: true },
      orderBy: { rating: 'desc' },
      take: 10,
    });
    const totalDoctors = await this.prisma.doctorProfile.count();
    const verifiedDoctors = await this.prisma.doctorProfile.count({ where: { isVerified: true } });

    return { topDoctors: doctors, totalDoctors, verifiedDoctors };
  }

  private async getPharmacyAnalytics() {
    const totalPharmacies = await this.prisma.pharmacyProfile.count();
    const verifiedPharmacies = await this.prisma.pharmacyProfile.count({ where: { isVerified: true } });
    const totalMedicines = await this.prisma.medicine.count();
    const lowStock = await this.prisma.medicine.count({ where: { stock: { lte: 10 } } });

    return { totalPharmacies, verifiedPharmacies, totalMedicines, lowStockCount: lowStock };
  }

  async getDatabaseBackup(adminId: string) {
    const [users, systemSettings, auditLogs, healthContent, aiLogs] = await Promise.all([
      this.prisma.user.findMany({
        select: {
          id: true,
          email: true,
          phoneNumber: true,
          role: true,
          status: true,
          language: true,
          createdAt: true,
        },
      }),
      this.prisma.systemSetting.findMany(),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 1000 }),
      this.prisma.healthContent.findMany(),
      this.prisma.aILog.findMany({ orderBy: { createdAt: 'desc' }, take: 1000 }),
    ]);

    await this.audit.log(adminId, 'DATABASE_BACKUP_EXPORT', 'SystemSetting', 'bulk', { count: users.length });

    return {
      exportedAt: new Date().toISOString(),
      exportedBy: adminId,
      tables: {
        users,
        systemSettings,
        auditLogs,
        healthContent,
        aiLogs,
      },
    };
  }

  // ─── System Health ──────────────────────────────────────────
  async getSystemHealth() {
    const startTime = Date.now();
    let dbStatus = 'healthy';

    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = 'unhealthy';
    }

    const dbLatency = Date.now() - startTime;
    const memUsage = process.memoryUsage();

    return {
      database: { status: dbStatus, latencyMs: dbLatency },
      memory: {
        heapUsedMB: Math.round(memUsage.heapUsed / 1024 / 1024),
        heapTotalMB: Math.round(memUsage.heapTotal / 1024 / 1024),
        rssMB: Math.round(memUsage.rss / 1024 / 1024),
      },
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  // ─── Appointments Management ──────────────────────────────────
  async getAppointments(query: { page?: string; limit?: string; status?: string; search?: string }) {
    const page = parseInt(query.page || '1');
    const limit = parseInt(query.limit || '20');
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { patient: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { patient: { lastName: { contains: query.search, mode: 'insensitive' } } },
        { doctor: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { doctor: { lastName: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const [appointments, total] = await Promise.all([
      this.prisma.consultation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledFor: 'desc' },
        include: {
          patient: true,
          doctor: true,
        },
      }),
      this.prisma.consultation.count({ where }),
    ]);

    return { appointments, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
