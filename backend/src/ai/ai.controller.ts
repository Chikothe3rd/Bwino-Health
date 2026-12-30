import { Controller, Post, Body, UseInterceptors, UploadedFile, Res, UseGuards, Request, BadRequestException, Get, Param } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';
import * as fs from 'fs';
import { Throttle } from '@nestjs/throttler';
import { AccessService } from '../access/access.service';
import { ChatRequestDto } from './dto/chat-request.dto';

@Controller('ai')
export class AiController {
  constructor(
    private aiService: AiService,
    private access: AccessService,
  ) {}

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @Post('chat')
  async chat(@Request() req: any, @Body() body: ChatRequestDto) {
    const text = (body.message || body.query || '').trim();
    if (!text) throw new BadRequestException('Message is required.');
    const lang = body.language || 'ENGLISH';
    const history = (body.history || []).slice(-12);
    const userId = req.user?.id || req.user?.sub || 'guest';
    return this.aiService.generateResponse(text, lang, history, userId);
  }

  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @Post('voice-full')
  @UseInterceptors(FileInterceptor('audio'))
  async voiceFull(
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
    @Body('language') language: string = 'ENGLISH',
    @Body('history') historyStr: string = '[]',
    @Res() res: any
  ) {
    if (!file?.path) {
      throw new BadRequestException('Audio file is required.');
    }
    let history = [];
    try {
      history = JSON.parse(historyStr);
      if (!Array.isArray(history)) history = [];
      history = history.slice(-12);
    } catch (_e) {
      history = [];
    }
    const userId = req.user?.id || req.user?.sub || 'guest';

    try {
      // 1. Transcribe (STT)
      const transcript = await this.aiService.transcribeAudio(file.path);

      // 2. Generate Text Response (LLM) with User Context
      const { response } = await this.aiService.generateResponse(transcript, language, history, userId);

      // 3. Generate Speech (TTS)
      const audioBuffer = await this.aiService.generateSpeech(response);

      // Clean up uploaded file
      if (fs.existsSync(file.path)) fs.unlink(file.path, () => {});

      return res.json({
        transcript,
        response,
        audioBase64: audioBuffer.toString('base64'),
      });
    } catch (error) {
      // Ensure cleanup on error
      if (file && fs.existsSync(file.path)) fs.unlink(file.path, () => {});
      throw error;
    }
  }

  @Get('briefing/:patientId')
  @UseGuards(JwtAuthGuard)
  async getBriefing(@Request() req, @Param('patientId') patientId: string) {
    await this.access.requirePatientAccess(req.user.id, { id: patientId });
    return this.aiService.generateDoctorBriefing(patientId);
  }
}
