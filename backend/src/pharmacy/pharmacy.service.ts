import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ReceiptService } from './receipt.service';
import { CreateMedicineDto, CreateOrderDto, UpdateMedicineDto, UpdatePharmacyProfileDto } from './dto/pharmacy.dto';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class PharmacyService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private receiptService: ReceiptService,
    private realtime: TelemedicineGateway,
    private audit: AuditService
  ) {}

  private withOrderTotal(order: any) {
    const totalAmount = (order.items || []).reduce(
      (sum: number, item: any) => sum + item.priceAtTime * item.quantity,
      0,
    );
    return { ...order, totalAmount };
  }

  async getPharmacyProfile(userId: string) {
    const pharmacy = await this.prisma.pharmacyProfile.findUnique({
      where: { userId },
      include: {
        medicines: { orderBy: { updatedAt: 'desc' } },
        orders: {
          include: {
            patient: { include: { user: true } },
            items: { include: { medicine: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!pharmacy) throw new NotFoundException('Pharmacy profile not found');
    return {
      ...pharmacy,
      orders: pharmacy.orders.map((order) => this.withOrderTotal(order)),
    };
  }

  async updatePharmacyProfile(userId: string, data: UpdatePharmacyProfileDto) {
    const pharmacy = await this.getPharmacyProfile(userId);
    const updated = await this.prisma.pharmacyProfile.update({
      where: { id: pharmacy.id },
      data
    });
    await this.audit.log(userId, 'PROFILE_UPDATE', 'PharmacyProfile', pharmacy.id, { before: { name: pharmacy.name, address: pharmacy.address, phoneNumber: pharmacy.phoneNumber }, after: data });
    this.broadcastProfileUpdate(pharmacy.id, 'profile-edited');
    return updated;
  }

  private broadcastProfileUpdate(pharmacyId: string, reason: string) {
    this.realtime.broadcast('profile-updated', {
      type: 'PROFILE',
      pharmacyId,
      reason,
      updatedAt: new Date().toISOString(),
    });
  }

  async addMedicine(userId: string, data: CreateMedicineDto) {
    const pharmacy = await this.getPharmacyProfile(userId);
    const medicine = await this.prisma.medicine.create({
      data: {
        ...data,
        pharmacyId: pharmacy.id
      }
    });
    await this.audit.log(userId, 'STOCK_CREATE', 'Medicine', medicine.id, { medicineName: medicine.name, stock: medicine.stock });
    this.broadcastInventoryUpdate(pharmacy.id, 'medicine-added');
    
    await this.notifications.send(userId, 'Medicine Added', `Successfully added ${medicine.name} to inventory.`, 'SYSTEM');

    return medicine;
  }

  async getMedicines(userId: string) {
    const pharmacy = await this.getPharmacyProfile(userId);
    return pharmacy.medicines;
  }

  async updateMedicine(userId: string, medicineId: string, data: UpdateMedicineDto & { imageUrl?: string }) {
    const pharmacy = await this.getPharmacyProfile(userId);
    const medicine = await this.prisma.medicine.findUnique({ where: { id: medicineId } });
    
    if (!medicine || medicine.pharmacyId !== pharmacy.id) {
      throw new ForbiddenException('You do not have permission to update this medicine');
    }

    const updated = await this.prisma.medicine.update({
      where: { id: medicineId },
      data
    });
    await this.audit.log(userId, 'STOCK_UPDATE', 'Medicine', medicineId, { before: { stock: medicine.stock, price: medicine.price }, after: data });
    this.broadcastInventoryUpdate(pharmacy.id, 'medicine-updated');

    await this.notifications.send(userId, 'Medicine Updated', `Successfully updated ${medicine.name}.`, 'SYSTEM');

    return updated;
  }

  async deleteMedicine(userId: string, medicineId: string) {
    const pharmacy = await this.getPharmacyProfile(userId);
    const medicine = await this.prisma.medicine.findUnique({ where: { id: medicineId } });
    
    if (!medicine || medicine.pharmacyId !== pharmacy.id) {
      throw new ForbiddenException('You do not have permission to delete this medicine');
    }

    const deleted = await this.prisma.medicine.delete({ where: { id: medicineId } });
    await this.audit.log(userId, 'STOCK_DELETE', 'Medicine', medicineId, { medicineName: medicine.name });
    this.broadcastInventoryUpdate(pharmacy.id, 'medicine-deleted');
    return deleted;
  }

  async deleteExpiredMedicines(userId: string) {
    const pharmacy = await this.getPharmacyProfile(userId);
    const result = await this.prisma.medicine.deleteMany({
      where: {
        pharmacyId: pharmacy.id,
        expiresAt: {
          lt: new Date()
        }
      }
    });
    await this.audit.log(userId, 'STOCK_BULK_DELETE_EXPIRED', 'PharmacyProfile', pharmacy.id, { count: result.count });
    this.broadcastInventoryUpdate(pharmacy.id, 'expired-medicines-deleted');
    return result;
  }

  async getOrders(userId: string) {
    const pharmacy = await this.prisma.pharmacyProfile.findUnique({ where: { userId } });
    if (!pharmacy) throw new NotFoundException('Pharmacy profile not found');

    const orders = await this.prisma.order.findMany({
      where: { pharmacyId: pharmacy.id },
      include: {
        patient: { include: { user: true } },
        pharmacy: true,
        items: { include: { medicine: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map((order) => this.withOrderTotal(order));
  }

  // Public/Patient endpoints
  async getAllPharmacies(query?: string) {
    return this.prisma.pharmacyProfile.findMany({
      where: {
        ...(query ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { 
              medicines: {
                some: {
                  name: { contains: query, mode: 'insensitive' }
                }
              }
            }
          ]
        } : {})
      },
      select: {
        id: true,
        name: true,
        address: true,
        phoneNumber: true,
        operatingHours: true,
        serviceRadiusKm: true,
        deliveryAvailable: true,
        acceptsMobileMoney: true,
        mobileMoneyNumber: true,
        latitude: true,
        longitude: true,
        rating: true,
        reviewCount: true,
        medicines: {
          where: { stock: { gt: 0 } },
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            stock: true,
            category: true,
            imageUrl: true,
          }
        }
      },
      orderBy: {
        rating: 'desc'
      }
    });
  }

  async addReview(patientUserId: string, pharmacyId: string, rating: number, comment?: string) {
    const patient = await this.prisma.patientProfile.findUnique({ where: { userId: patientUserId } });
    if (!patient) throw new NotFoundException('Patient not found');

    const review = await this.prisma.pharmacyReview.create({
      data: {
        pharmacyId,
        patientId: patient.id,
        rating,
        comment
      }
    });

    // Update Pharmacy aggregate rating
    const reviews = await this.prisma.pharmacyReview.findMany({ where: { pharmacyId } });
    const avgRating = reviews.reduce((acc, curr) => acc + curr.rating, 0) / reviews.length;
    
    await this.prisma.pharmacyProfile.update({
      where: { id: pharmacyId },
      data: {
        rating: avgRating,
        reviewCount: reviews.length
      }
    });

    this.broadcastProfileUpdate(pharmacyId, 'review-added');

    return review;
  }

  async getMedicineStock(medicineId: string) {
    return this.prisma.medicine.findUnique({
      where: { id: medicineId },
      include: { pharmacy: true }
    });
  }

  async createOrder(userId: string, data: CreateOrderDto) {
    const patient = await this.prisma.patientProfile.findUnique({ where: { userId } });
    if (!patient) throw new NotFoundException('Patient profile not found');

    if (!data.items?.length) throw new BadRequestException('Order must contain at least one medicine');

    const medicines = await this.prisma.medicine.findMany({
      where: {
        id: { in: data.items.map((item) => item.medicineId) },
        pharmacyId: data.pharmacyId,
      },
    });
    const medicineById = new Map(medicines.map((medicine) => [medicine.id, medicine]));

    for (const item of data.items) {
      const medicine = medicineById.get(item.medicineId);
      if (!medicine) throw new BadRequestException('One or more medicines are not available at this pharmacy');
      if (medicine.stock < item.quantity) {
        throw new BadRequestException(`${medicine.name} only has ${medicine.stock} units available`);
      }
    }

    const order = await this.prisma.$transaction(async (tx) => {
      for (const item of data.items) {
        await tx.medicine.update({
          where: { id: item.medicineId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      return tx.order.create({
        data: {
          patientId: patient.id,
          pharmacyId: data.pharmacyId,
          status: 'PENDING',
          items: {
            create: data.items.map(item => ({
              medicineId: item.medicineId,
              quantity: item.quantity,
              priceAtTime: medicineById.get(item.medicineId)!.price
            }))
          }
        },
        include: {
          pharmacy: true,
          patient: { include: { user: true } },
          items: { include: { medicine: true } },
        }
      });
    });

    // Notify Pharmacy
    await this.notifications.send(
      order.pharmacy.userId,
      'New Medicine Order',
      `You have a new medicine order. Please check your dashboard.`,
      'ORDER'
    );

    this.realtime.emitToUser(order.pharmacy.userId, 'new-order', { orderId: order.id, pharmacyId: order.pharmacyId });
    this.realtime.emitToUser(userId, 'data-update', { type: 'ORDER', orderId: order.id });
    this.broadcastInventoryUpdate(order.pharmacyId, 'order-created');

    return this.withOrderTotal(order);
  }

  async getOrderWithDetails(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        pharmacy: true,
        patient: { include: { user: true } },
        items: { include: { medicine: true } }
      }
    });
    if (!order) throw new NotFoundException('Order not found');
    return this.withOrderTotal(order);
  }

  async generateReceipt(order: any) {
    return this.receiptService.generateReceiptHtml(order);
  }

  async updateOrderStatus(userId: string, orderId: string, status: string, estimatedMinutes?: number) {
    const pharmacy = await this.getPharmacyProfile(userId);
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { patient: { include: { user: true } }, pharmacy: true }
    });

    if (!order || order.pharmacyId !== pharmacy.id) {
      throw new ForbiddenException('You do not have permission to update this order');
    }

    const updatedOrder = await this.prisma.order.update({
      where: { id: orderId },
      data: { 
        status: status as any,
        estimatedMinutes: estimatedMinutes || null
      },
      include: {
        patient: { include: { user: true } },
        pharmacy: true,
        items: { include: { medicine: true } },
      },
    });

    // Notify Patient
    let message = `Your order #${orderId.slice(0, 8)} has been ${status.toLowerCase()}.`;
    if (status === 'ACCEPTED' && estimatedMinutes) {
      message += ` Estimated arrival in ${estimatedMinutes} minutes.`;
    } else if (status === 'READY') {
      message = `Your order #${orderId.slice(0, 8)} is ready for pickup or dispatch.`;
    } else if (status === 'DELIVERED') {
      message = `Your order #${orderId.slice(0, 8)} has been completed.`;
    } else if (status === 'REJECTED') {
      message = `We're sorry, your order #${orderId.slice(0, 8)} was rejected by the pharmacy. Any payments will be refunded.`;
    }

    await this.notifications.send(
      order.patient.userId,
      `Order ${status.charAt(0) + status.slice(1).toLowerCase()}`,
      message,
      'ORDER'
    );

    await this.audit.log(userId, 'ORDER_STATUS_CHANGE', 'Order', orderId, { beforeStatus: order.status, afterStatus: status, estimatedMinutes });

    this.realtime.emitToUser(order.patient.userId, 'data-update', { type: 'ORDER', orderId, status });
    this.realtime.emitToUser(order.patient.userId, 'order-status-updated', { orderId, status, estimatedMinutes });

    return this.withOrderTotal(updatedOrder);
  }

  async getMyOrders(userId: string) {
    const patient = await this.prisma.patientProfile.findUnique({ where: { userId } });
    if (!patient) return [];
    
    const orders = await this.prisma.order.findMany({
      where: { patientId: patient.id },
      include: {
        pharmacy: true,
        items: { include: { medicine: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    return orders.map((order) => this.withOrderTotal(order));
  }

  async bulkUpdateInventory(userId: string, updates: { id: string; stock: number; price?: number }[]) {
    const pharmacy = await this.getPharmacyProfile(userId);
    
    // Validate all medicines belong to this pharmacy
    const ids = updates.map(u => u.id);
    const medicines = await this.prisma.medicine.findMany({
      where: { id: { in: ids }, pharmacyId: pharmacy.id }
    });

    if (medicines.length !== updates.length) {
      throw new ForbiddenException('Some medicines do not belong to your pharmacy');
    }

    // Perform updates in a transaction
    const result = await this.prisma.$transaction(
      updates.map(u => this.prisma.medicine.update({
        where: { id: u.id },
        data: { stock: u.stock, ...(u.price !== undefined && { price: u.price }) }
      }))
    );

    await this.prisma.pharmacyProfile.update({
      where: { id: pharmacy.id },
      data: { lastSyncAt: new Date() },
    });

    await this.audit.log(userId, 'STOCK_BULK_UPDATE', 'PharmacyProfile', pharmacy.id, { updates });

    this.broadcastInventoryUpdate(pharmacy.id, 'bulk-update');

    return result;
  }

  private broadcastInventoryUpdate(pharmacyId: string, reason: string) {
    this.realtime.broadcast('inventory-updated', {
      type: 'INVENTORY',
      pharmacyId,
      reason,
      updatedAt: new Date().toISOString(),
    });
  }

  async getInventoryInsights(userId: string) {
    const pharmacy = await this.getPharmacyProfile(userId);

    // Low stock: medicines at or below their reorder level
    const lowStock = pharmacy.medicines.filter(
      (m: any) => m.stock <= (m.reorderLevel ?? pharmacy.defaultReorderLevel ?? 10) && m.stock > 0
    );

    // Out of stock
    const outOfStock = pharmacy.medicines.filter((m: any) => m.stock <= 0);

    // Expiring soon: within 90 days
    const now = new Date();
    const ninetyDaysOut = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    const expiringSoon = pharmacy.medicines.filter(
      (m: any) => m.expiresAt && new Date(m.expiresAt) <= ninetyDaysOut && new Date(m.expiresAt) > now
    );

    // Already expired
    const expired = pharmacy.medicines.filter(
      (m: any) => m.expiresAt && new Date(m.expiresAt) <= now
    );

    // Reorder suggestions: calculate order velocity from recent orders (last 30 days)
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const recentOrders = await this.prisma.order.findMany({
      where: {
        pharmacyId: pharmacy.id,
        createdAt: { gte: thirtyDaysAgo },
        status: { notIn: ['REJECTED', 'CANCELLED'] },
      },
      include: { items: true },
    });

    // Count quantity sold per medicine in the last 30 days
    const velocityMap = new Map<string, number>();
    for (const order of recentOrders) {
      for (const item of order.items) {
        velocityMap.set(item.medicineId, (velocityMap.get(item.medicineId) || 0) + item.quantity);
      }
    }

    const reorderSuggestions = pharmacy.medicines
      .map((m: any) => {
        const velocity = velocityMap.get(m.id) || 0;
        const daysOfStock = velocity > 0 ? Math.round((m.stock / velocity) * 30) : 999;
        return { ...m, velocity, daysOfStock };
      })
      .filter((m: any) => m.velocity > 0 && m.daysOfStock <= 14) // will run out within 2 weeks
      .sort((a: any, b: any) => a.daysOfStock - b.daysOfStock)
      .slice(0, 10);

    // Prescription matches: active prescriptions sent to this pharmacy that we have stock for
    const pendingPrescriptions = await this.prisma.prescription.findMany({
      where: {
        pharmacyId: pharmacy.id,
        status: 'PENDING',
      },
      include: {
        consultation: {
          include: { patient: true, doctor: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const prescriptionMatches = pendingPrescriptions.map((rx: any) => {
      const medications = rx.medications || [];
      const matches = medications.map((med: any) => {
        const inventoryMatch = pharmacy.medicines.find(
          (m: any) => m.name.toLowerCase() === (med.name || '').toLowerCase()
        );
        return {
          name: med.name,
          dosage: med.dosage,
          inStock: !!inventoryMatch,
          stockCount: inventoryMatch?.stock || 0,
        };
      });
      return {
        prescriptionId: rx.id,
        patientName: rx.consultation?.patient
          ? `${rx.consultation.patient.firstName} ${rx.consultation.patient.lastName}`
          : 'Patient',
        doctorName: rx.consultation?.doctor
          ? `Dr. ${rx.consultation.doctor.lastName}`
          : 'Doctor',
        createdAt: rx.createdAt,
        medications: matches,
        canFill: matches.every((m: any) => m.inStock),
      };
    });

    return {
      lowStock,
      outOfStock,
      expiringSoon,
      expired,
      reorderSuggestions,
      prescriptionMatches,
      summary: {
        totalMedicines: pharmacy.medicines.length,
        lowStockCount: lowStock.length,
        outOfStockCount: outOfStock.length,
        expiringCount: expiringSoon.length,
        expiredCount: expired.length,
        fillablePrescriptions: prescriptionMatches.filter((p: any) => p.canFill).length,
        totalPendingPrescriptions: prescriptionMatches.length,
      },
    };
  }

  async confirmPayment(patientUserId: string, orderId: string) {
    const patient = await this.prisma.patientProfile.findUnique({ where: { userId: patientUserId } });
    if (!patient) throw new NotFoundException('Patient profile not found');

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { pharmacy: true, patient: true, items: { include: { medicine: true } } },
    });

    if (!order || order.patientId !== patient.id) {
      throw new ForbiddenException('You do not have permission to confirm payment for this order');
    }

    if (order.status !== 'PENDING') {
      return this.withOrderTotal(order); // Already progressed — idempotent
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'PAID' },
      include: {
        pharmacy: true,
        patient: { include: { user: true } },
        items: { include: { medicine: true } },
      },
    });

    // Notify pharmacy of payment received
    await this.notifications.send(
      order.pharmacy.userId,
      'Payment Received',
      `Order #${orderId.slice(0, 8)} has been paid. Please check your dashboard to accept.`,
      'ORDER',
    );
    this.realtime.emitToUser(order.pharmacy.userId, 'new-order', {
      orderId,
      pharmacyId: order.pharmacyId,
      status: 'PAID',
    });
    await this.audit.log(patientUserId, 'ORDER_PAYMENT_CONFIRMED', 'Order', orderId, {
      beforeStatus: 'PENDING',
      afterStatus: 'PAID',
    });

    return this.withOrderTotal(updated);
  }
}

