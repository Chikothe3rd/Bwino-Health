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
  async markAsRead(@Request() req, @Param('id') id: string) {
    return this.notificationsService.markAsRead(req.user.id, id);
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
  async deleteNotification(@Request() req, @Param('id') id: string) {
    return this.notificationsService.delete(req.user.id, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('online-doctors')
  async getOnlineDoctors() {
    return this.notificationsService.getOnlineDoctorIds();
  }
}
