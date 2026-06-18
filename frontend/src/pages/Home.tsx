import React, { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useTransform, useMotionValue } from 'framer-motion';
import { 
  ShieldCheck, Video, 
  ArrowRight, CheckCircle2, Zap, 
  ChevronRight, Briefcase
} from 'lucide-react';
import Magnetic from '../components/Magnetic';

/* ── Components ── */

const BiometryRing = () => (
  <div className="biometry-ring-container">
    <div className="biometry-ring outer" />
    <div className="biometry-ring inner" />
    <div className="biometry-glass-core" />
  </div>
);

const GRID_NODES = [...Array(24)].map((_, i) => ({
  id: i,
  duration: 4 + Math.random() * 4,
  delay: Math.random() * 5,
  left: `${Math.random() * 100}%`,
  top: `${Math.random() * 100}%`
}));

const PulseGrid = () => {
  return (
    <div className="pulse-grid-container">
      {GRID_NODES.map((node) => (
        <motion.div
          key={node.id}
          className="grid-node"
          animate={{ opacity: [0.05, 0.2, 0.05], scale: [1, 1.2, 1] }}
          transition={{ duration: node.duration, repeat: Infinity, delay: node.delay }}
          style={{ left: node.left, top: node.top }}
        />
      ))}
    </div>
  );
};

const ECGLine = () => (
  <div className="ecg-container">
    <svg className="ecg-svg" viewBox="0 0 1000 100" preserveAspectRatio="none">
      <path
        className="ecg-path"
        d="M0,50 L200,50 L210,40 L220,60 L230,50 L280,50 L300,10 L320,90 L340,50 L400,50 L410,45 L420,55 L430,50 L600,50 L610,40 L620,60 L630,50 L680,50 L700,10 L720,90 L740,50 L800,50 L810,45 L820,55 L830,50 L1000,50"
      />
    </svg>
    <div className="ecg-scanner" />
  </div>
);

interface FeatureCardProps {
  icon: React.ElementType;
  title: string;
  desc: string;
  delay: number;
}

const FeatureCard = ({ icon: Icon, title, desc, delay }: FeatureCardProps) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useTransform(y, [-100, 100], [10, -10]);
  const rotateY = useTransform(x, [-100, 100], [-10, 10]);

  function handleMouse(event: React.MouseEvent) {
    const rect = event.currentTarget.getBoundingClientRect();
    x.set(event.clientX - rect.left - rect.width / 2);
    y.set(event.clientY - rect.top - rect.height / 2);
  }

  function handleMouseLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay }}
      onMouseMove={handleMouse}
      onMouseLeave={handleMouseLeave}
      style={{ rotateX, rotateY, perspective: 1000 }}
      className="feature-card-wrapper"
    >
      <div className="feature-card">
        <div className="feature-icon-box">
          <Icon className="feature-icon" size={28} />
        </div>
        <h3>{title}</h3>
        <p>{desc}</p>
        <div className="card-shine" />
      </div>
    </motion.div>
  );
};

interface StatCounterProps {
  target: string | number;
  label: string;
  suffix?: string;
}

const StatCounter = ({ target, label, suffix = "" }: StatCounterProps) => {
  const [count, setCount] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        let start = 0;
        const end = parseFloat(target.toString().replace(/[^0-9.]/g, ''));
        const duration = 2000;
        const increment = end / (duration / 16);
        const timer = setInterval(() => {
          start += increment;
          if (start >= end) {
            setCount(end);
            clearInterval(timer);
          } else {
            setCount(Math.floor(start));
          }
        }, 16);
      }
    }, { threshold: 0.5 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target]);

  return (
    <div ref={ref} className="stat-box">
      <div className="stat-number">{count}{suffix}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
};

/* ── Main Page ── */

const Home: React.FC = () => {
  const navigate = useNavigate();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  
  const [onlineDoctors, setOnlineDoctors] = useState(12);

  useEffect(() => {
    const interval = setInterval(() => {
      setOnlineDoctors(prev => Math.max(8, Math.min(24, prev + (Math.random() > 0.5 ? 1 : -1))));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  function handleMouseMove(e: React.MouseEvent) {
    mouseX.set(e.clientX);
    mouseY.set(e.clientY);
  }

  return (
    <div className="landing-root" onMouseMove={handleMouseMove}>
      {/* ── Section: Hero ── */}
      <section className="hero-section">
        {/* The Elite Background Layers */}
        <div className="hero-aurora-bg">
          <PulseGrid />
          <div className="hero-noise" />
          <BiometryRing />
        </div>
        
        {/* Scanning Sweep */}
        <motion.div 
          animate={{ top: ['-20%', '120%'] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className="hero-scan-line" 
        />
        
        <ECGLine />

        <motion.div 
          initial="initial"
          animate="animate"
          variants={{
            animate: { transition: { staggerChildren: 0.1 } }
          }}
          className="hero-container container"
        >
          <motion.div 
            variants={{
              initial: { opacity: 0, scale: 0.8, filter: 'blur(20px)' },
              animate: { opacity: 1, scale: 1, filter: 'blur(0px)' }
            }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="availability-badge"
          >
            <div className="dot" />
            <span>{onlineDoctors} Specialists Online</span>
          </motion.div>

          <motion.h1 
            variants={{
              initial: { opacity: 0, y: 30, filter: 'blur(15px)' },
              animate: { opacity: 1, y: 0, filter: 'blur(0px)' }
            }}
            transition={{ duration: 1, ease: "easeOut" }}
            className="hero-title"
          >
            Digital Frontdoor to <br />
            <span className="gradient-text">Elite Healthcare.</span>
          </motion.h1>

          <motion.p 
            variants={{
              initial: { opacity: 0, y: 20, filter: 'blur(10px)' },
              animate: { opacity: 1, y: 0, filter: 'blur(0px)' }
            }}
            transition={{ duration: 1, ease: "easeOut" }}
            className="hero-subtitle"
          >
            Bwino Health delivers high-density medical precision through AI-driven 
            remote monitoring and high-fidelity video consultations.
          </motion.p>

          <motion.div 
            variants={{
              initial: { opacity: 0, y: 20, filter: 'blur(10px)' },
              animate: { opacity: 1, y: 0, filter: 'blur(0px)' }
            }}
            className="hero-actions"
          >
            <Magnetic>
              <motion.button 
                whileHover={{ scale: 1.05, boxShadow: '0 30px 60px -15px rgba(22,163,74,0.3)' }}
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate('/register')}
                className="btn-primary-v2"
              >
                Start Your Journey Now <ArrowRight size={20} />
              </motion.button>
            </Magnetic>
            <Magnetic>
              <button onClick={() => navigate('/login')} className="btn-outline-v2">
                Sign In Now
              </button>
            </Magnetic>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2, duration: 1 }}
            className="hero-trust"
          >
            <div className="trust-avatars">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="avatar-circle">
                   <img src={`https://i.pravatar.cc/40?img=${i+10}`} alt="user" />
                </div>
              ))}
              <div className="avatar-plus">+10k</div>
            </div>
            <span>Trusted by Zambians across all provinces</span>
          </motion.div>
        </motion.div>

        <div className="hero-bottom-curve">
           <svg viewBox="0 0 1440 320" preserveAspectRatio="none"><path fill="#ffffff" fillOpacity="1" d="M0,96L48,112C96,128,192,160,288,186.7C384,213,480,235,576,213.3C672,192,768,128,864,122.7C960,117,1056,171,1152,186.7C1248,203,1344,181,1392,170.7L1440,160L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"></path></svg>
        </div>
      </section>

      {/* ── Section: High-Density Live Ticker ── */}
      <div className="ticker-wrapper">
        <div className="ticker-content scroll-fast">
          {[1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4].map((_, idx) => (
            <div key={idx} className="ticker-item">
              <span className="ticker-tag">LIVE</span>
              <span className="ticker-text">
                {idx % 4 === 0 ? "Patient in Lusaka just consulted specialized Cardiology" : 
                 idx % 4 === 1 ? "ZMW 5.00 consultation successfully completed in Kitwe" : 
                 idx % 4 === 2 ? "Pharmacy in Ndola just restocked Essential Medicines" :
                 "New Doctor verified in Chipata — Pediatric Specialist"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Section: Statistics ── */}
      <section className="stats-section">
        <div className="container">
          <div className="stats-grid">
            <StatCounter target="15000" suffix="+" label="Satisfied Patients" />
            <StatCounter target="250" suffix="+" label="Verified Doctors" />
            <StatCounter target="500" suffix="+" label="Active Pharmacies" />
            <StatCounter target="4.9" suffix=" ★" label="App Store Rating" />
          </div>
        </div>
      </section>

      {/* ── Section: Features ── */}
      <section className="features-section">
        <div className="container">
          <div className="section-header">
            <motion.span 
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              className="overline"
            >
              Why Bwino Health?
            </motion.span>
            <h2>Built for modern Zambian healthcare.</h2>
            <p>We've removed the barriers to quality care. Fast, affordable, and private.</p>
          </div>

          <div className="features-grid">
            <FeatureCard 
              icon={Zap} 
              delay={0} 
              title="AI Symptom Guide" 
              desc="Get instant medical guidance in English, Bemba, Lozi, or Tonga. Available 24/7 at no cost." 
            />
            <FeatureCard 
              icon={Video} 
              delay={0.1} 
              title="Professional Consultation" 
              desc="Face-to-face video calls with verified doctors. (Doctors set their own consultation fees)." 
            />
            <FeatureCard 
              icon={ShieldCheck} 
              delay={0.2} 
              title="Health Vault" 
              desc="Your medical records, prescriptions, and history stored in a secure, encrypted space." 
            />
            <FeatureCard 
              icon={Briefcase} 
              delay={0.3} 
              title="Register as a Doctor" 
              desc="No 5+ years experience required — register now! Your experience will naturally affect the consultation fee you set." 
            />
          </div>
        </div>
      </section>

      {/* ── Section: Health Vault Teaser ── */}
      <section className="vault-teaser">
        <div className="container teaser-container">
          <div className="teaser-content">
            <h2>Your Health History, <br />Always in Your Pocket.</h2>
            <p>Access your full medical journey perfectly summarized by AI for your next doctor's visit.</p>
            <ul className="teaser-list">
              <li><CheckCircle2 size={20} className="check" /> Encrypted prescriptions & notes</li>
              <li><CheckCircle2 size={20} className="check" /> AI-generated health summaries</li>
              <li><CheckCircle2 size={20} className="check" /> Shareable records with specialists</li>
            </ul>
          </div>
          <div className="teaser-visual">
            <motion.div 
              initial={{ rotate: -5, y: 20 }}
              whileInView={{ rotate: 1, y: 0 }}
              className="vault-card-mock"
            >
              <div className="mock-header">
                 <div className="mock-user">
                   <div className="mock-avatar">
                      <img src="/lameck_avatar.png" alt="Lameck" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                   </div>
                   <div>
                     <div className="mock-name">Lameck Zimba</div>
                     <div className="mock-id">ID: BW-92384</div>
                   </div>
                 </div>
              </div>
              <div className="mock-body">
                <div className="mock-item">
                  <span>Blood Type</span>
                  <strong>O Positive</strong>
                </div>
                <div className="mock-item">
                  <span>Last Visit</span>
                  <strong>March 25th 2026</strong>
                </div>
                <div className="mock-chart">
                  <div className="bar" style={{ height: '40%' }} />
                  <div className="bar" style={{ height: '70%' }} />
                  <div className="bar" style={{ height: '55%' }} />
                  <div className="bar" style={{ height: '90%' }} />
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── Section: Final CTA ── */}
      <section className="final-cta">
        <div className="container">
          <div className="cta-box">
            <h2>Experience the future of healthcare today.</h2>
            <p>Sign up now and get your first AI health analysis in seconds.</p>
            <button onClick={() => navigate('/register')} className="btn-white">
              Get Started Now <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </section>

      <style>{`
        .landing-root { color: #0f172a; overflow-x: hidden; }
        .container { max-width: 1200px; margin: 0 auto; padding: 0 24px; position: relative; }
        
        /* Hero */
        .hero-section { position: relative; padding: 140px 0 180px; min-height: 100vh; display: flex; align-items: center; overflow: hidden; background: #fff; }
        
        /* Elite Pulse Grid */
        .pulse-grid-container { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
        .grid-node { position: absolute; width: 4px; height: 4px; background: #22c55e; border-radius: 50%; box-shadow: 0 0 10px #22c55e; opacity: 0.1; }

        /* Biometry Ring System */
        .biometry-ring-container { 
          position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); 
          width: 800px; height: 800px; display: flex; align-items: center; justify-content: center; 
          z-index: 0; pointer-events: none; opacity: 0.6;
        }
        .biometry-ring { 
          position: absolute; border-radius: 50%; border: 1.5px dashed rgba(34, 197, 94, 0.15);
          animation: rotate 60s linear infinite; 
        }
        .biometry-ring.outer { width: 100%; height: 100%; border-style: dotted; animation-direction: reverse; }
        .biometry-ring.inner { width: 70%; height: 70%; border-style: dashed; }
        .biometry-glass-core { 
          width: 40%; height: 40%; background: radial-gradient(circle, rgba(34,197,94,0.05) 0%, transparent 70%); 
          backdrop-filter: blur(40px); border-radius: 50%;
        }
        @keyframes rotate { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        .aurora-blob { display: none; }
        
        .hero-scan-line { position: absolute; width: 100%; height: 1px; background: linear-gradient(90deg, transparent, rgba(34, 197, 94, 0.2), transparent); box-shadow: 0 0 20px rgba(34, 197, 94, 0.4); z-index: 2; pointer-events: none; }
        
        .hero-noise { position: absolute; inset: 0; background: radial-gradient(circle, rgba(34,197,94,0.02) 0%, transparent 70%); opacity: 0.4; }
        
        .hero-container { z-index: 10; display: flex; flex-direction: column; align-items: center; text-align: center; }
        .availability-badge { display: flex; align-items: center; gap: 10px; background: #f0fdf4; color: #16a34a; padding: 10px 24px; border-radius: 99px; font-weight: 850; font-size: 1rem; margin-bottom: 36px; border: 2px solid #bbf7d0; box-shadow: 0 12px 24px -6px rgba(22,197,94,0.15); }
        .dot { width: 12px; height: 12px; background: #22c55e; border-radius: 50%; position: relative; }
        .dot::after { content: ''; position: absolute; inset: -4px; border: 3px solid #22c55e; border-radius: 50%; animation: pulse 2s infinite; }
        @keyframes pulse { 0% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(3.5); } }
        
        .hero-title { font-size: clamp(3.5rem, 9vw, 6.5rem); font-weight: 1000; line-height: 0.95; letter-spacing: -0.07em; margin-bottom: 28px; color: #020617; }
        .gradient-text { color: #16a34a; }
        .hero-subtitle { font-size: clamp(1.2rem, 2.5vw, 1.6rem); color: #475569; max-width: 760px; margin-bottom: 56px; line-height: 1.5; font-weight: 500; letter-spacing: -0.01em; }
        
        .hero-actions { display: flex; gap: 24px; flex-wrap: wrap; justify-content: center; z-index: 20; position: relative; }
        .btn-primary-v2 { background: #0f172a; color: #fff; padding: 22px 48px; border-radius: 22px; font-weight: 900; font-size: 1.2rem; border: none; cursor: pointer; display: flex; align-items: center; gap: 14px; box-shadow: 0 30px 60px -15px rgba(15,23,42,0.45); transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1); }
        .btn-primary-v2:hover { transform: translateY(-3px) scale(1.02); }
        .btn-outline-v2 { background: transparent; color: #0f172a; padding: 22px 48px; border-radius: 22px; font-weight: 800; font-size: 1.2rem; border: 3px solid #e2e8f0; cursor: pointer; transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1); background: rgba(255,255,255,0.4); backdrop-filter: blur(8px); }
        .btn-outline-v2:hover { border-color: #0f172a; background: rgba(15,23,42,0.02); }
        
        .hero-trust { margin-top: 100px; display: flex; align-items: center; gap: 20px; color: #475569; font-weight: 750; font-size: 1.1rem; }
        .trust-avatars { display: flex; }
        .avatar-circle { width: 44px; height: 44px; border-radius: 50%; border: 4px solid #fff; margin-left: -14px; overflow: hidden; background: #e2e8f0; box-shadow: 0 4px 10px rgba(0,0,0,0.1); }
        .avatar-circle:first-child { margin-left: 0; }
        .avatar-plus { width: 44px; height: 44px; border-radius: 50%; border: 4px solid #fff; margin-left: -14px; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 1000; box-shadow: 0 4px 10px rgba(0,0,0,0.1); }
        .hero-bottom-curve { position: absolute; bottom: -5px; left: 0; width: 100%; height: 180px; pointer-events: none; }
        
        /* Ticker */
        .ticker-wrapper { background: #0f172a; padding: 24px 0; overflow: hidden; white-space: nowrap; border-top: 1px solid rgba(255,255,255,0.08); }
        .ticker-content { display: flex; align-items: center; gap: 100px; width: fit-content; }
        .scroll-fast { animation: ticker 30s linear infinite; }
        @keyframes ticker { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
        .ticker-item { display: flex; align-items: center; gap: 16px; }
        .ticker-tag { background: #22c55e; color: #fff; padding: 6px 14px; border-radius: 10px; font-size: 0.8rem; font-weight: 1000; letter-spacing: 0.05em; }
        .ticker-text { color: #f1f5f9; font-weight: 800; font-size: 1.1rem; }
        
        /* Stats */
        .stats-section { padding: 120px 0; background: #fff; }
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 64px; }
        .stat-box { text-align: center; }
        .stat-number { font-size: 4.5rem; font-weight: 1000; color: #0f172a; letter-spacing: -0.06em; line-height: 1; margin-bottom: 12px; }
        .stat-label { color: #64748b; font-weight: 900; font-size: 1.1rem; text-transform: uppercase; letter-spacing: 0.1em; }
        
        /* Features */
        .features-section { padding: 160px 0; background: #f8fafc; }
        .section-header { text-align: center; margin-bottom: 120px; }
        .overline { color: #16a34a; font-weight: 1000; text-transform: uppercase; letter-spacing: 0.2em; font-size: 1rem; display: block; margin-bottom: 16px; }
        .section-header h2 { font-size: 4rem; font-weight: 1000; letter-spacing: -0.05em; margin-bottom: 24px; }
        .section-header p { color: #475569; font-size: 1.4rem; max-width: 720px; margin: 0 auto; font-weight: 500; line-height: 1.6; }
        
        .features-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 48px; }
        .feature-card { background: #fff; padding: 56px; border-radius: 48px; border: 2px solid #e2e8f0; position: relative; overflow: hidden; height: 100%; transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1); }
        .feature-icon-box { width: 80px; height: 80px; background: #f0fdf4; color: #16a34a; border-radius: 26px; display: flex; align-items: center; justify-content: center; margin-bottom: 32px; transition: transform 0.4s; }
        .feature-card h3 { font-size: 1.8rem; font-weight: 1000; margin-bottom: 24px; color: #0f172a; letter-spacing: -0.03em; }
        .feature-card p { color: #475569; line-height: 1.7; font-weight: 500; font-size: 1.15rem; }
        .card-shine { position: absolute; inset: 0; background: linear-gradient(135deg, transparent 0%, rgba(22,163,74,0.05) 50%, transparent 100%); opacity: 0; transition: opacity 0.4s; }
        .feature-card:hover { border-color: #16a34a; box-shadow: 0 40px 80px -20px rgba(22,163,74,0.15); transform: translateY(-8px); }
        .feature-card:hover .feature-icon-box { transform: scale(1.15) rotate(5deg); }
        .feature-card:hover .card-shine { opacity: 1; }
        
        /* Teaser */
        .vault-teaser { padding: 160px 0; border-top: 1px solid #e2e8f0; background: #fff; }
        .teaser-container { display: flex; align-items: center; gap: 120px; flex-wrap: wrap; }
        .teaser-content { flex: 1.3; min-width: 320px; }
        .teaser-content h2 { font-size: 4.5rem; font-weight: 1000; line-height: 1.0; margin-bottom: 32px; letter-spacing: -0.06em; }
        .teaser-content p { font-size: 1.5rem; color: #475569; margin-bottom: 56px; font-weight: 500; line-height: 1.6; }
        .teaser-list { list-style: none; display: flex; flex-direction: column; gap: 24px; }
        .teaser-list li { display: flex; align-items: center; gap: 20px; font-weight: 900; color: #0f172a; font-size: 1.25rem; }
        .check { color: #16a34a; }
        
        .teaser-visual { flex: 1; min-width: 360px; display: flex; justify-content: center; perspective: 2000px; }
        .vault-card-mock { width: 420px; background: #fff; border-radius: 44px; padding: 40px; box-shadow: 0 60px 120px -30px rgba(15,23,42,0.25); border: 2.5px solid #e2e8f0; }
        .mock-header { margin-bottom: 48px; }
        .mock-user { display: flex; align-items: center; gap: 24px; }
        .mock-avatar { width: 80px; height: 80px; border-radius: 28px; background: #f1f5f9; overflow: hidden; border: 1px solid #e2e8f0; }
        .mock-name { font-weight: 1000; font-size: 1.5rem; }
        .mock-id { font-size: 1rem; color: #94a3b8; font-weight: 800; }
        .mock-body { display: flex; flex-direction: column; gap: 32px; }
        .mock-item { display: flex; justify-content: space-between; font-size: 1.1rem; }
        .mock-item span { color: #64748b; font-weight: 800; }
        .mock-item strong { color: #0f172a; font-weight: 1000; }
        .mock-chart { height: 140px; display: flex; align-items: flex-end; gap: 16px; margin-top: 24px; background: #f8fafc; border-radius: 28px; padding: 20px; border: 1.5px solid #f1f5f9; }
        .bar { flex: 1; background: #22c55e; border-radius: 8px; opacity: 0.8; transition: height 1.2s cubic-bezier(0.16, 1, 0.3, 1); }
        
        /* Final CTA */
        .final-cta { padding: 120px 0 200px; }
        .cta-box { background: #0f172a; padding: 120px 48px; border-radius: 60px; text-align: center; color: #fff; background-image: radial-gradient(circle at 10% 20%, rgba(34,197,94,0.2) 0%, transparent 40%); box-shadow: 0 60px 120px -30px rgba(0,0,0,0.5); position: relative; overflow: hidden; }
        .cta-box h2 { font-size: 4.5rem; font-weight: 1000; margin-bottom: 28px; letter-spacing: -0.06em; line-height: 1.0; }
        .cta-box p { font-size: 1.6rem; margin-bottom: 64px; opacity: 0.95; font-weight: 600; max-width: 680px; margin-left: auto; margin-right: auto; line-height: 1.5; }
        .btn-white { background: #fff; color: #0f172a; border: none; padding: 24px 64px; border-radius: 28px; font-weight: 1000; font-size: 1.4rem; cursor: pointer; display: inline-flex; align-items: center; gap: 16px; transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1); }
        .btn-white:hover { transform: translateY(-5px) scale(1.05); box-shadow: 0 30px 60px rgba(0,0,0,0.4); color: #16a34a; }
        
        .ecg-container {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: 1;
          opacity: 0.12;
          display: flex;
          align-items: center;
        }

        .ecg-svg {
          width: 200%;
          height: 160px;
          animation: ecg-scroll 10s linear infinite;
        }

        .ecg-path {
          fill: none;
          stroke: #22c55e;
          stroke-width: 2.5;
          stroke-linecap: round;
          stroke-linejoin: round;
          filter: drop-shadow(0 0 12px rgba(34, 197, 94, 1));
        }

        .ecg-scanner {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 250px;
          background: linear-gradient(to right, transparent, rgba(34, 197, 94, 0.15), transparent);
          animation: ecg-scan 5s ease-in-out infinite;
          left: -250px;
        }

        @keyframes ecg-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }

        @keyframes ecg-scan {
          0% { left: -250px; }
          100% { left: 100%; }
        }

        @media (max-width: 768px) {
          .hero-title { font-size: 4.2rem; }
          .hero-actions { flex-direction: column; width: 100%; max-width: 440px; }
          .btn-primary-v2, .btn-outline-v2 { width: 100%; justify-content: center; }
          .stat-number { font-size: 3.2rem; }
          .teaser-container { gap: 80px; }
          .cta-box { padding: 100px 24px; }
          .cta-box h2 { font-size: 3.2rem; }
          .teaser-content h2 { font-size: 3.5rem; }
        }
      `}</style>
    </div>
  );
};

export default Home;
