import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request, Query, UseInterceptors, UploadedFile, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { multerConfig } from '../common/utils/upload.config';
import { PharmacyService } from './pharmacy.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BulkStockDto, PharmacyReviewDto, CreateMedicineDto, CreateOrderDto, UpdateMedicineDto, UpdateOrderStatusDto, UpdatePharmacyProfileDto } from './dto/pharmacy.dto';

@Controller('pharmacy')
export class PharmacyController {
  constructor(private readonly pharmacyService: PharmacyService) {}

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  getProfile(@Request() req) {
    return this.pharmacyService.getPharmacyProfile(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  updateProfile(@Request() req, @Body() data: UpdatePharmacyProfileDto) {
    return this.pharmacyService.updatePharmacyProfile(req.user.userId, data);
  }

  @UseGuards(JwtAuthGuard)
  @Get('medicines')
  getMedicines(@Request() req) {
    return this.pharmacyService.getMedicines(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('medicines')
  addMedicine(@Request() req, @Body() data: CreateMedicineDto) {
    return this.pharmacyService.addMedicine(req.user.userId, data);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('medicines/:id')
  updateMedicine(@Request() req, @Param('id') id: string, @Body() data: UpdateMedicineDto) {
    return this.pharmacyService.updateMedicine(req.user.userId, id, data);
  }

  @UseGuards(JwtAuthGuard)
  @Post('medicines/:id/image')
  @UseInterceptors(FileInterceptor('file', multerConfig))
  async uploadMedicineImage(@Request() req, @Param('id') id: string, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('File is required');
    const imageUrl = `/uploads/${file.filename}`;
    return this.pharmacyService.updateMedicine(req.user.userId, id, { imageUrl });
  }

  @UseGuards(JwtAuthGuard)
  @Delete('medicines/:id')
  deleteMedicine(@Request() req, @Param('id') id: string) {
    return this.pharmacyService.deleteMedicine(req.user.userId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('expired-medicines')
  deleteExpiredMedicines(@Request() req) {
    const userId = req.user.userId || req.user.id || req.user.sub;
    return this.pharmacyService.deleteExpiredMedicines(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders')
  getOrders(@Request() req) {
    return this.pharmacyService.getOrders(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders/my-orders')
  getMyOrders(@Request() req) {
    const userId = req.user.id || req.user.sub || req.user.userId;
    return this.pharmacyService.getMyOrders(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('order')
  createOrder(@Request() req, @Body() data: CreateOrderDto) {
    return this.pharmacyService.createOrder(req.user.userId, data);
  }


  @UseGuards(JwtAuthGuard)
  @Post('order/:id/status')
  updateStatus(@Request() req, @Param('id') id: string, @Body() data: UpdateOrderStatusDto) {
    const userId = req.user.id || req.user.sub || req.user.userId;
    return this.pharmacyService.updateOrderStatus(userId, id, data.status, data.estimatedMinutes);
  }

  // Patient confirms payment — transitions order PENDING → PAID
  @UseGuards(JwtAuthGuard)
  @Post('order/:id/confirm-payment')
  async confirmPayment(@Request() req, @Param('id') orderId: string) {
    const userId = req.user.id || req.user.sub || req.user.userId;
    return this.pharmacyService.confirmPayment(userId, orderId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/reviews')
  addReview(@Request() req, @Param('id') pharmacyId: string, @Body() data: PharmacyReviewDto) {
    const patientUserId = req.user.id || req.user.sub || req.user.userId;
    return this.pharmacyService.addReview(patientUserId, pharmacyId, data.rating, data.comment);
  }

  // Public endpoint for patients to find pharmacies/medicines
  @Get('all')
  getAll(@Query('query') query: string) {
    return this.pharmacyService.getAllPharmacies(query);
  }

  @UseGuards(JwtAuthGuard)
  @Post('inventory/bulk')
  bulkUpdateInventory(@Request() req, @Body() { updates }: BulkStockDto) {
    const userId = req.user.id || req.user.sub || req.user.userId;
    return this.pharmacyService.bulkUpdateInventory(userId, updates);
  }

  @UseGuards(JwtAuthGuard)
  @Get('insights')
  getInsights(@Request() req) {
    return this.pharmacyService.getInventoryInsights(req.user.userId);
  }
}
