import { Controller, Post, Body, UseGuards, Request, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SyncStockDto } from './dto/pharmacy.dto';
import { Role } from '@prisma/client';

@Controller('pharmacy')
export class PharmacySyncController {
  constructor(private prisma: PrismaService) {}

  @UseGuards(JwtAuthGuard)
  @Post('sync')
  async syncInventory(@Request() req: any, @Body() data: SyncStockDto) {
    if (req.user.role !== Role.PHARMACY) {
      throw new ForbiddenException('Only pharmacies can sync inventory');
    }

    const pharmacy = await this.prisma.pharmacyProfile.findUnique({
      where: { userId: req.user.id }
    });

    if (!pharmacy) {
      throw new ForbiddenException('Pharmacy profile not found');
    }

    // Bulk update medicines
    // In a production environment with many medicines, we would use a more efficient bulk update
    for (const item of data.inventory) {
      await this.prisma.medicine.updateMany({
        where: { 
          id: item.id,
          pharmacyId: pharmacy.id
        },
        data: { stock: item.stock }
      });
    }

    await (this.prisma.pharmacyProfile as any).update({
      where: { id: pharmacy.id },
      data: { lastSyncAt: new Date() }
    });

    return { success: true, lastSyncAt: new Date() };
  }
}
