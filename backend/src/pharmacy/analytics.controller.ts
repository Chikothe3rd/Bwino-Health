import { Controller, Get, UseGuards, Request, ForbiddenException, Query } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('pharmacy/analytics')
@UseGuards(JwtAuthGuard)
export class AnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly auditService: AuditService
  ) {}

  @Get('dashboard')
  async getPharmacyDashboard(@Request() req) {
    const userId = req.user.id || req.user.sub || req.user.userId;
    return this.analyticsService.getPharmacyAnalytics(userId);
  }

  @Get('audit-logs')
  async getAuditLogs(@Request() req, @Query('page') page?: string, @Query('limit') limit?: string) {
    const userId = req.user.id || req.user.sub || req.user.userId;
    const take = limit ? parseInt(limit) : 15;
    const skip = page ? (parseInt(page) - 1) * take : 0;
    return this.auditService.getActivityByUser(userId, skip, take);
  }

  @Get('system')
  async getSystemDashboard(@Request() req) {
    if (req.user.role !== 'ADMIN') {
      throw new ForbiddenException('Admin access only');
    }
    return this.analyticsService.getSystemAnalytics();
  }
}
