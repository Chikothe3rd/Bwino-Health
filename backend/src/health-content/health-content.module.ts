import { Module } from '@nestjs/common';
import { HealthContentService } from './health-content.service';
import { HealthContentController } from './health-content.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [HealthContentService],
  controllers: [HealthContentController],
  exports: [HealthContentService],
})
export class HealthContentModule {}
