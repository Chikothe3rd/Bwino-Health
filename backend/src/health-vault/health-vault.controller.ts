import { Controller, Get, Post, Body, UseGuards, Request, UseInterceptors, UploadedFile, BadRequestException, Param, Res } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { multerConfig, uploadDir } from '../common/utils/upload.config';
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

  /** Health documents are private: they are only served here, after a check. */
  @UseGuards(JwtAuthGuard)
  @Get('files/:recordId')
  async getFile(@Request() req, @Param('recordId') recordId: string, @Res() res: Response) {
    const name = await this.vaultService.getFileName(req.user.id, recordId);
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(name, { root: uploadDir, cacheControl: false }, (err) => {
      if (err && !res.headersSent) res.status(404).json({ message: 'File not found.' });
    });
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Get('passport/:token')
  getPassport(@Param('token') token: string, @Request() req) {
    return this.vaultService.getPassportData(req.user.id, token);
  }

  @UseGuards(JwtAuthGuard)
  @Get('scan-history')
  getScanHistory(@Request() req) {
    return this.vaultService.getPassportScanHistory(req.user.userId);
  }
}
