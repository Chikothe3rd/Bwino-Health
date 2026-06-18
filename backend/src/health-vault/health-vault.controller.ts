import { Controller, Get, Post, Body, UseGuards, Request, UseInterceptors, UploadedFile, BadRequestException, Param } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { multerConfig } from '../common/utils/upload.config';
import { HealthVaultService } from './health-vault.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

import { CreateHealthRecordDto } from './dto/create-health-record.dto';

@Controller('health-vault')
export class HealthVaultController {
  constructor(private readonly vaultService: HealthVaultService) {}

  @UseGuards(JwtAuthGuard)
  @Post('record')
  addRecord(@Request() req, @Body() data: CreateHealthRecordDto) {
    return this.vaultService.addRecord(req.user.userId, data);
  }

  @UseGuards(JwtAuthGuard)
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', multerConfig))
  async uploadRecord(@Request() req, @UploadedFile() file: Express.Multer.File, @Body('title') title: string, @Body('category') category: string) {
    if (!file) throw new BadRequestException('File is required');
    const fileUrl = `/uploads/${file.filename}`;
    return this.vaultService.addRecord(req.user.userId, { title, category, fileUrl });
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  getVault(@Request() req) {
    return this.vaultService.getVault(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('summary')
  getSummary(@Request() req) {
    return this.vaultService.generateAiSummary(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('passport-token')
  getPassportToken(@Request() req) {
    return this.vaultService.generatePassportToken(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('passport/:token')
  getPassport(@Param('token') token: string, @Request() req) {
    // If the request comes from an authenticated user (doctor), pass their info
    const viewerId = req.user?.userId;
    // Extract name if available, or use a default
    const viewerName = req.user?.role === 'DOCTOR' ? (req.user.name || `Dr. ${req.user.firstName || ''} ${req.user.lastName || ''}`.trim()) : undefined;
    return this.vaultService.getPassportData(token, viewerId, viewerName);
  }

  @UseGuards(JwtAuthGuard)
  @Get('scan-history')
  getScanHistory(@Request() req) {
    return this.vaultService.getPassportScanHistory(req.user.userId);
  }
}
