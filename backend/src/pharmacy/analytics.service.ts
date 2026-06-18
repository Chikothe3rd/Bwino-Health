import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getPharmacyAnalytics(userId: string) {
    const pharmacy = await this.prisma.pharmacyProfile.findUnique({
      where: { userId }
    });
    if (!pharmacy) {
      throw new Error(`Pharmacy profile not found for user ${userId}`);
    }
    const pharmacyId = pharmacy.id;

    // 1. Order Conversion
    const totalOrders = await this.prisma.order.count({ where: { pharmacyId } });
    const deliveredOrders = await this.prisma.order.count({ where: { pharmacyId, status: 'DELIVERED' } });
    const cancelledOrders = await this.prisma.order.count({ where: { pharmacyId, status: 'CANCELLED' } });
    const orderConversionRate = totalOrders > 0 ? (deliveredOrders / totalOrders) * 100 : 0;

    // 2. Average Turnaround Time (in minutes) for DELIVERED orders
    const delivered = await this.prisma.order.findMany({
      where: { pharmacyId, status: 'DELIVERED' },
      select: { createdAt: true, updatedAt: true }
    });
    let totalMinutes = 0;
    delivered.forEach(o => {
      const durationMs = new Date(o.updatedAt).getTime() - new Date(o.createdAt).getTime();
      totalMinutes += durationMs / (1000 * 60);
    });
    const avgTurnaroundMinutes = delivered.length > 0 ? totalMinutes / delivered.length : 0;

    // 3. Stockout Events Count
    const stockoutCount = await this.prisma.medicine.count({
      where: { pharmacyId, stock: 0 }
    });

    // 4. Top Requested Medicines
    const orderItems = await this.prisma.orderItem.findMany({
      where: { order: { pharmacyId } },
      include: { medicine: true }
    });

    const medCounts: Record<string, { name: string; quantity: number }> = {};
    orderItems.forEach(item => {
      const medName = item.medicine?.name || 'Unknown';
      if (!medCounts[medName]) {
        medCounts[medName] = { name: medName, quantity: 0 };
      }
      medCounts[medName].quantity += item.quantity;
    });
    const topMedicines = Object.values(medCounts)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    // 5. Revenue Over Time (Daily) for PAID, ACCEPTED, READY, DELIVERED orders
    const completedOrders = await this.prisma.order.findMany({
      where: {
        pharmacyId,
        status: { in: ['PAID', 'ACCEPTED', 'READY', 'DELIVERED'] }
      },
      include: { items: true },
      orderBy: { createdAt: 'asc' }
    });

    const revenueByDay: Record<string, number> = {};
    completedOrders.forEach(order => {
      const day = new Date(order.createdAt).toISOString().split('T')[0];
      const orderRevenue = order.items.reduce((sum, item) => sum + (item.quantity * item.priceAtTime), 0);
      revenueByDay[day] = (revenueByDay[day] || 0) + orderRevenue;
    });

    const revenueOverTime = Object.entries(revenueByDay).map(([date, revenue]) => ({
      date,
      revenue
    }));

    return {
      orderConversionRate,
      deliveredCount: deliveredOrders,
      cancelledCount: cancelledOrders,
      totalOrders,
      avgTurnaroundMinutes,
      stockoutCount,
      topMedicines,
      revenueOverTime
    };
  }

  async getSystemAnalytics() {
    // 1. Consultation utilization rate
    const totalSlots = await this.prisma.availabilitySlot.count();
    const bookedSlots = await this.prisma.availabilitySlot.count({ where: { isBooked: true } });
    const utilizationRate = totalSlots > 0 ? (bookedSlots / totalSlots) * 100 : 0;

    // 2. Platform-wide order volume
    const totalOrders = await this.prisma.order.count();

    // 3. Active user counts by role
    const patientsCount = await this.prisma.patientProfile.count();
    const doctorsCount = await this.prisma.doctorProfile.count();
    const pharmaciesCount = await this.prisma.pharmacyProfile.count();

    return {
      utilizationRate,
      totalSlots,
      bookedSlots,
      totalOrders,
      userCounts: {
        patients: patientsCount,
        doctors: doctorsCount,
        pharmacies: pharmaciesCount
      }
    };
  }
}
