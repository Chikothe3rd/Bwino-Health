import { ApiService } from './api.service';

export class MonitoringService extends ApiService {
  static async getPatientMetrics(patientId: string) {
    return this.get<any[]>(`/monitoring/metrics/${patientId}`);
  }

  static async logMetric(data: { type: string; value: string }) {
    return this.post<any>('/monitoring/metric', data);
  }

  static async getPatientNotes(patientId: string) {
    return this.get<any[]>(`/monitoring/patient/${patientId}`);
  }

  static async getHealthInsight() {
    return this.get<{ insight: string }>('/monitoring/insight');
  }
}
