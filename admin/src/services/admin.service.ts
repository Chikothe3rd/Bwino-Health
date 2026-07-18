import { ApiService } from './api.service';

export class AdminApiService extends ApiService {
  // Dashboard
  static getDashboard() { return this.get<any>('/admin/dashboard'); }

  // Users
  static getUsers(params?: Record<string, string>) {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get<any>(`/admin/users${query}`);
  }
  static getUserById(id: string) { return this.get<any>(`/admin/users/${id}`); }
  static createUser(data: any) { return this.post<any>('/admin/users', data); }
  static updateUserRole(id: string, role: string) { return this.patch<any>(`/admin/users/${id}/role`, { role }); }
  static updateUserStatus(id: string, status: string) { return this.patch<any>(`/admin/users/${id}/status`, { status }); }
  static verifyUser(id: string, isVerified: boolean) { return this.patch<any>(`/admin/users/${id}/verify`, { isVerified }); }
  static deleteUser(id: string) { return this.delete<any>(`/admin/users/${id}`); }

  // Appointments
  static getAppointments(params?: Record<string, string>) {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get<any>(`/admin/appointments${query}`);
  }

  // Audit Logs
  static getAuditLogs(params?: Record<string, string>) {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get<any>(`/admin/audit-logs${query}`);
  }

  // System Settings
  static getSystemSettings() { return this.get<any>('/admin/system-settings'); }
  static updateSystemSettings(settings: { key: string; value: string }[]) {
    return this.patch<any>('/admin/system-settings', { settings });
  }

  // Health Content
  static getHealthContent(params?: Record<string, string>) {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get<any>(`/admin/health-content${query}`);
  }
  static createHealthContent(data: { title: string; content: string }) {
    return this.post<any>('/admin/health-content', data);
  }
  static updateHealthContent(id: string, data: { title?: string; content?: string }) {
    return this.patch<any>(`/admin/health-content/${id}`, data);
  }
  static deleteHealthContent(id: string) { return this.delete<any>(`/admin/health-content/${id}`); }

  // Analytics
  static getAnalytics() { return this.get<any>('/admin/analytics'); }

  // System Health
  static getSystemHealth() { return this.get<any>('/admin/system-health'); }
  static getDatabaseBackup() { return this.get<any>('/admin/backup'); }
}
