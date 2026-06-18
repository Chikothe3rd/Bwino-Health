import { ApiService } from './api.service';

export class PharmacyService extends ApiService {
  static async getMyOrders() {
    return this.get<any[]>('/pharmacy/orders/my-orders');
  }

  static async getPharmacies() {
    return this.get<any[]>('/pharmacy/all');
  }

  static async getMedicines(pharmacyId: string) {
    return this.get<any[]>(`/pharmacy/${pharmacyId}/medicines`);
  }

  static async placeOrder(data: any) {
    return this.post<any>('/pharmacy/order', data);
  }

  static async addReview(pharmacyId: string, rating: number, comment?: string) {
    return this.post<any>(`/pharmacy/${pharmacyId}/reviews`, { rating, comment });
  }
}
