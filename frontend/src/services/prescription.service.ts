import { ApiService } from './api.service';

export class PrescriptionService extends ApiService {
  static async getPatientPrescriptions() {
    return this.get<any[]>('/prescriptions/patient');
  }
}
