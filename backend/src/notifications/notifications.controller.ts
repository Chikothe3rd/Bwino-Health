import { Controller, Get, Post, Delete, Param, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getMyNotifications(@Request() req) {
    const userId = req.user.id || req.user.sub;
    return this.notificationsService.getRecent(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('read/:id')
  async markAsRead(@Param('id') id: string) {
    return this.notificationsService.markAsRead(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('read-all')
  async markAllAsRead(@Request() req) {
    const userId = req.user.id || req.user.sub;
    return this.notificationsService.markAllAsRead(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('all')
  async deleteAll(@Request() req) {
    const userId = req.user.id || req.user.sub;
    return this.notificationsService.deleteAll(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteNotification(@Param('id') id: string) {
    return this.notificationsService.delete(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('online-doctors')
  async getOnlineDoctors() {
    return this.notificationsService.getOnlineDoctorIds();
  }
}
