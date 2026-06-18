import { API_BASE_URL as API_URL } from '../config/api';

export interface HealthKnowledge {
  id: string;
  title: string;
  content: string;
}

/**
 * Service to handle medical knowledge when the user is offline.
 * It periodically pulls from the sync endpoint (handled by Service Worker)
 * and providing a search mechanism.
 */
class OfflineKnowledge {
  private cache: HealthKnowledge[] = [];

  /**
   * Warm up the cache by fetching the sync endpoint.
   * The Service Worker will catch this and serve from cache or update.
   */
  async sync() {
    try {
      const res = await fetch(`${API_URL}/health-content/sync`);
      if (res.ok) {
        this.cache = await res.json();
      }
    } catch (err) {
      console.warn('Offline Sync: Unable to reach sync endpoint.', err);
    }
  }

  /**
   * Search local cache for relevant health information.
   */
  search(query: string): HealthKnowledge[] {
    if (this.cache.length === 0) return [];
    
    const keywords = query.toLowerCase().split(/\s+/).filter(k => k.length > 2);
    
    return this.cache.filter(item => {
      const title = item.title.toLowerCase();
      const content = item.content.toLowerCase();
      
      return keywords.some(k => title.includes(k) || content.includes(k));
    }).slice(0, 3); // Return top 3 matches
  }

  getCache() {
    return this.cache;
  }
}

export const offlineKnowledge = new OfflineKnowledge();
