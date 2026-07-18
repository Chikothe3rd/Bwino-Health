import {
  Controller, Get, Post, Patch, Delete,
  Param, Query, Body, Request,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminService } from './admin.service';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateSystemSettingsDto } from './dto/update-system-settings.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // ─── Dashboard ───────────────────────────────────────────────
  @Get('dashboard')
  getDashboard() {
    return this.adminService.getDashboard();
  }

  // ─── User Management ────────────────────────────────────────
  @Get('users')
  getUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.getUsers({ page, limit, role, status, search });
  }

  @Get('users/:id')
  getUserById(@Param('id') id: string) {
    return this.adminService.getUserById(id);
  }

  @Post('users')
  createUser(@Body() dto: CreateUserDto, @Request() req) {
    return this.adminService.createUser(dto, req.user.id);
  }

  @Patch('users/:id/role')
  updateUserRole(@Param('id') id: string, @Body() dto: UpdateUserRoleDto, @Request() req) {
    return this.adminService.updateUserRole(id, dto.role, req.user.id);
  }

  @Patch('users/:id/status')
  updateUserStatus(@Param('id') id: string, @Body() dto: UpdateUserStatusDto, @Request() req) {
    return this.adminService.updateUserStatus(id, dto.status, req.user.id);
  }

  @Patch('users/:id/verify')
  toggleUserVerification(@Param('id') id: string, @Body('isVerified') isVerified: boolean, @Request() req) {
    return this.adminService.toggleUserVerification(id, isVerified, req.user.id);
  }

  @Delete('users/:id')
  @HttpCode(HttpStatus.OK)
  deleteUser(@Param('id') id: string, @Request() req) {
    return this.adminService.deleteUser(id, req.user.id);
  }

  // ─── Audit Logs ─────────────────────────────────────────────
  @Get('audit-logs')
  getAuditLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('userId') userId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.adminService.getAuditLogs({ page, limit, action, entityType, userId, startDate, endDate });
  }

  // ─── System Settings ───────────────────────────────────────
  @Get('system-settings')
  getSystemSettings() {
    return this.adminService.getSystemSettings();
  }

  @Patch('system-settings')
  updateSystemSettings(@Body() dto: UpdateSystemSettingsDto, @Request() req) {
    return this.adminService.updateSystemSettings(dto.settings, req.user.id);
  }

  // ─── Health Content ─────────────────────────────────────────
  @Get('health-content')
  getHealthContent(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.adminService.getHealthContent(parseInt(page || '1'), parseInt(limit || '20'));
  }

  @Post('health-content')
  createHealthContent(@Body() body: { title: string; content: string }, @Request() req) {
    return this.adminService.createHealthContent(body, req.user.id);
  }

  @Patch('health-content/:id')
  updateHealthContent(@Param('id') id: string, @Body() body: { title?: string; content?: string }, @Request() req) {
    return this.adminService.updateHealthContent(id, body, req.user.id);
  }

  @Delete('health-content/:id')
  @HttpCode(HttpStatus.OK)
  deleteHealthContent(@Param('id') id: string, @Request() req) {
    return this.adminService.deleteHealthContent(id, req.user.id);
  }

  // ─── Analytics ──────────────────────────────────────────────
  @Get('analytics')
  getAnalytics() {
    return this.adminService.getAnalytics();
  }

  @Get('backup')
  getDatabaseBackup(@Request() req) {
    return this.adminService.getDatabaseBackup(req.user.id);
  }

  // ─── System Health ──────────────────────────────────────────
  @Get('system-health')
  getSystemHealth() {
    return this.adminService.getSystemHealth();
  }

  // ─── Appointments Management ──────────────────────────────────
  @Get('appointments')
  getAppointments(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.getAppointments({ page, limit, status, search });
  }
}
