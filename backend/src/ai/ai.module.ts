import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { MulterModule } from '@nestjs/platform-express';
import { join } from 'path';

@Module({
  imports: [
    PrismaModule,
    MulterModule.register({
      dest: join(process.cwd(), 'uploads'),
      limits: {
        fileSize: 8 * 1024 * 1024, // 8 MB
      },
      fileFilter: (_req, file, cb) => {
        const allowed = ['audio/webm', 'audio/wav', 'audio/mpeg', 'audio/mp4', 'audio/ogg'];
        cb(null, allowed.includes(file.mimetype));
      },
    }),
  ],
  providers: [AiService],
  controllers: [AiController],
  exports: [AiService],
})
export class AiModule {}
