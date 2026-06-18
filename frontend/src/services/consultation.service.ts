import { ApiService } from './api.service';

export class ConsultationService extends ApiService {
  static async getDoctors() {
    return this.get<any[]>('/consultations/doctors');
  }

  static async getMyConsultations() {
    return this.get<any[]>('/consultations/my-consultations');
  }

  static async createConsultation(data: any) {
    return this.post<any>('/consultations/create', data);
  }
}
