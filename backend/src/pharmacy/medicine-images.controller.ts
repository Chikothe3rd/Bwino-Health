import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { uploadDir } from '../common/utils/upload.config';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Medicine photos are public. Health documents share the uploads folder, so
 * only a file that belongs to a medicine is served here.
 */
@Controller('uploads')
export class MedicineImagesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':name')
  async getImage(@Param('name') name: string, @Res() res: Response) {
    const medicine = /^[\w-]+\.(png|jpe?g|webp)$/i.test(name)
      ? await this.prisma.medicine.findFirst({
          where: { imageUrl: `/uploads/${name}` },
          select: { id: true },
        })
      : null;
    if (!medicine) throw new NotFoundException('Image not found.');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.sendFile(name, { root: uploadDir }, (err) => {
      if (err && !res.headersSent) res.status(404).end();
    });
  }
}
