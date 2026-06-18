import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react';
import { HealthJourneyService } from '../services/healthJourney.service';
import type { HealthJourney } from '../services/healthJourney.service';

interface JourneyDiscoveryProps {
  onEnrolled: () => void;
}

const JourneyDiscovery: React.FC<JourneyDiscoveryProps> = ({ onEnrolled }) => {
  const [available, setAvailable] = useState<HealthJourney[]>([]);
  const [enrolling, setEnrolling] = useState<string | null>(null);

  useEffect(() => {
    fetchAvailable();
  }, []);

  const fetchAvailable = async () => {
    try {
      const data = await HealthJourneyService.getAvailable();
      setAvailable(data);
    } catch (err) {
      console.error('Failed to fetch available journeys', err);
    }
  };

  const handleEnroll = async (journeyId: string) => {
    setEnrolling(journeyId);
    try {
      await HealthJourneyService.enroll(journeyId);
      onEnrolled();
    } catch (err) {
      alert('Enrollment failed. Please try again.');
    } finally {
      setEnrolling(null);
    }
  };

  if (available.length === 0) return null;

  return (
    <div style={{ marginTop: 40 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <Sparkles size={24} color="var(--primary)" />
        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#14532d' }}>Discover Health Tracks</h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        {available.map(j => (
          <motion.div 
            key={j.id}
            whileHover={{ y: -4 }}
            transition={{ duration: 0.2 }}
            style={{ 
              background: '#fff', borderRadius: 24, padding: 24, 
              border: '1.5px solid #d1fae5', boxShadow: '0 10px 20px rgba(22, 163, 74, 0.08)',
              display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
              minHeight: 260
            }}
          >
            <div>
              <div style={{ 
                fontSize: '0.7rem', fontWeight: 800, color: 'var(--primary)', 
                background: 'var(--primary-light)', padding: '4px 10px', 
                borderRadius: 8, display: 'inline-block', marginBottom: 12,
                textTransform: 'uppercase'
              }}>
                {j.category}
              </div>
              <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', fontWeight: 800, color: '#000000' }}>{j.name}</h3>
              <p style={{ margin: 0, fontSize: '0.87rem', color: '#166534', lineHeight: 1.5, fontWeight: 500 }}>{j.description}</p>
              
              <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {j.milestones.slice(0, 2).map(m => (
                  <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: '#14532d', fontWeight: 600 }}>
                    <CheckCircle2 size={14} color="var(--primary)" />
                    <span>{m.title}</span>
                  </div>
                ))}
                {j.milestones.length > 2 && <span style={{ fontSize: '0.75rem', color: '#15803d', marginLeft: 22, fontWeight: 600 }}>+ {j.milestones.length - 2} more milestones</span>}
              </div>
            </div>

            <button 
              onClick={() => handleEnroll(j.id)}
              disabled={enrolling === j.id}
              style={{ 
                marginTop: 24, width: '100%', padding: '12px', borderRadius: 12, 
                background: 'var(--primary)', color: '#fff', border: '1px solid var(--primary)', 
                fontWeight: 700, cursor: 'pointer', display: 'flex', 
                alignItems: 'center', justifyContent: 'center', gap: 8,
                transition: 'all 0.2s ease'
              }}
            >
              {enrolling === j.id ? 'Enrolling...' : 'Join Track'} <ArrowRight size={16} />
            </button>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default JourneyDiscovery;
