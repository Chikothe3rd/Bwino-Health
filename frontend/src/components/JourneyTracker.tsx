import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Info, ArrowRight } from 'lucide-react';
import { HealthJourneyService } from '../services/healthJourney.service';
import type { UserJourney } from '../services/healthJourney.service';

const JourneyTracker: React.FC = () => {
  const [journeys, setJourneys] = useState<UserJourney[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJourney, setSelectedJourney] = useState<UserJourney | null>(null);

  useEffect(() => {
    fetchJourneys();
  }, []);

  const fetchJourneys = async () => {
    try {
      const data = await HealthJourneyService.getMyJourneys();
      setJourneys(data);
      if (data.length > 0 && !selectedJourney) {
        setSelectedJourney(data[0]);
      }
    } catch (err) {
      console.error('Failed to fetch journeys', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdvance = async (id: string) => {
    try {
      await HealthJourneyService.advance(id);
      await fetchJourneys();
    } catch (err) {
      console.error('Failed to advance journey', err);
    }
  };

  if (loading) return <div className="skeleton" style={{ height: 200, borderRadius: 24 }} />;

  if (journeys.length === 0) {
    return (
      <div style={{ padding: 32, textAlign: 'center', background: '#ffffff', borderRadius: 24, border: '1.5px dashed #86efac', boxShadow: '0 8px 24px rgba(22, 163, 74, 0.08)' }}>
        <Info size={40} color="#16a34a" style={{ marginBottom: 16 }} />
        <h3 style={{ margin: 0, fontWeight: 800, color: '#14532d' }}>No Active Health Journeys</h3>
        <p style={{ color: '#166534', fontSize: '0.92rem', fontWeight: 600, marginBottom: 20 }}>Join a specialized health track to get milestone-based guidance.</p>
        <button style={{ padding: '10px 20px', borderRadius: 12, background: '#16a34a', color: '#fff', border: '1px solid #16a34a', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s ease' }}>
          Explore Journeys
        </button>
      </div>
    );
  }

  const currentJourney = selectedJourney || journeys[0];
  const milestones = currentJourney.journey.milestones;
  const currentIndex = currentJourney.currentMilestone;

  return (
    <div style={{ background: '#fff', borderRadius: 28, padding: 32, border: '1.5px solid #d1fae5', boxShadow: '0 10px 20px rgba(22, 163, 74, 0.08)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#14532d', margin: 0 }}>{currentJourney.journey.name}</h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#166534', fontWeight: 600 }}>Category: {currentJourney.journey.category}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {journeys.map(j => (
            <button 
              key={j.id}
              onClick={() => setSelectedJourney(j)}
              style={{ 
                width: 12, height: 12, borderRadius: '50%', 
                background: selectedJourney?.id === j.id ? '#16a34a' : '#e2e8f0', 
                border: 'none', cursor: 'pointer', padding: 0 
              }}
            />
          ))}
        </div>
      </div>

      <div style={{ position: 'relative', paddingLeft: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ position: 'absolute', left: 7, top: 0, bottom: 0, width: 2, background: '#dcfce7' }} />
        
        {milestones.map((m, idx) => {
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const isFuture = idx > currentIndex;

          return (
            <div key={m.id} style={{ position: 'relative' }}>
              <div style={{ 
                position: 'absolute', left: -24, top: 4, width: 16, height: 16, 
                borderRadius: '50%', background: isCompleted ? '#16a34a' : isCurrent ? '#fff' : '#f1f5f9',
                border: isCurrent ? '2px solid #16a34a' : 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1
              }}>
                {isCompleted && <CheckCircle2 size={12} color="#fff" />}
                {isCurrent && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#16a34a' }} />}
              </div>

              <motion.div 
                animate={{ opacity: isFuture ? 0.5 : 1 }}
                style={{ 
                  background: isCurrent ? '#f0fdf4' : 'transparent',
                  padding: isCurrent ? '16px 20px' : '0 20px',
                  borderRadius: 20, border: isCurrent ? '1px solid #bbf7d0' : 'none'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: isCurrent ? '#166534' : '#14532d' }}>
                    {m.title}
                  </h4>
                  {isCurrent && (
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: 6, textTransform: 'uppercase' }}>
                      Active
                    </span>
                  )}
                </div>
                
                {isCurrent && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} style={{ overflow: 'hidden' }}>
                    <p style={{ fontSize: '0.9rem', color: '#166534', marginTop: 8, lineHeight: 1.5, fontWeight: 500 }}>{m.content}</p>
                    {m.recommendedAction && (
                      <div style={{ marginTop: 12, padding: '8px 12px', background: '#fff', borderRadius: 10, border: '1px solid #dcfce7', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Clock size={14} color="#16a34a" />
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#166534' }}>{m.recommendedAction}</span>
                      </div>
                    )}
                    <button 
                      onClick={() => handleAdvance(currentJourney.id)}
                      style={{ 
                        marginTop: 16, width: '100%', padding: '10px', borderRadius: 12, 
                        background: '#16a34a', color: '#fff', border: 'none', fontWeight: 700, 
                        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                        transition: 'all 0.2s ease'
                      }}
                    >
                      Complete Milestone <ArrowRight size={16} />
                    </button>
                  </motion.div>
                )}
              </motion.div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default JourneyTracker;
