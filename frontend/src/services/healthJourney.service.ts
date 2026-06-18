import { ApiService } from './api.service';

export interface Milestone {
  id: string;
  title: string;
  content: string;
  weekOffset: number;
  recommendedAction?: string;
}

export interface HealthJourney {
  id: string;
  name: string;
  category: string;
  description: string;
  milestones: Milestone[];
}

export interface UserJourney {
  id: string;
  journeyId: string;
  currentMilestone: number;
  status: 'ACTIVE' | 'COMPLETED';
  startDate: string;
  journey: HealthJourney;
}

export class HealthJourneyService extends ApiService {
  static async getAvailable() {
    return this.get<HealthJourney[]>('/health-journey/available');
  }

  static async enroll(journeyId: string) {
    return this.post<UserJourney>('/health-journey/enroll', { journeyId });
  }

  static async getMyJourneys() {
    return this.get<UserJourney[]>('/health-journey/my-journeys');
  }

  static async advance(userJourneyId: string) {
    return this.post<UserJourney>(`/health-journey/advance/${userJourneyId}`);
  }
}
