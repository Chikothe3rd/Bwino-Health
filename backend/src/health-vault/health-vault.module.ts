import { Module } from '@nestjs/common';
import { HealthVaultService } from './health-vault.service';
import { HealthVaultController } from './health-vault.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AiModule } from '../ai/ai.module';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    PrismaModule, 
    AiModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '1h' }, // Passports check tokens should be short-lived
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [HealthVaultService],
  controllers: [HealthVaultController],
  exports: [HealthVaultService]
})
export class HealthVaultModule {}
