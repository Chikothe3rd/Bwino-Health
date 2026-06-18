import React, { useState, useRef, useEffect } from 'react';
import { Send, Mic, Bot, User, ShieldAlert, Volume2, VolumeX, Trash2, Square, WifiOff, Globe, ChevronDown, MessageSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { API_BASE_URL as API_URL } from '../config/api';
import { offlineKnowledge } from '../services/offlineKnowledge';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  ts: Date;
}

const Chat: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([{
    id: '0',
    role: 'assistant',
    content: t('common.welcome'),
    ts: new Date(),
  }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [mode, setMode] = useState<'text' | 'voice'>('text');
  const [chatError, setChatError] = useState('');
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const REQUEST_TIMEOUT_MS = 35000;

  const languages = [
    { code: 'en', label: 'English' },
    { code: 'be', label: 'Bemba' },
    { code: 'lo', label: 'Lozi' },
    { code: 'to', label: 'Tonga' },
  ];

  const toBackendLanguage = (lng: string): 'ENGLISH' | 'BEMBA' | 'LOZI' | 'TONGA' => {
    const normalized = (lng || 'en').toLowerCase();
    if (normalized.startsWith('be')) return 'BEMBA';
    if (normalized.startsWith('lo')) return 'LOZI';
    if (normalized.startsWith('to')) return 'TONGA';
    return 'ENGLISH';
  };

  const getOfflineCopy = (lng: string) => {
    const lang = toBackendLanguage(lng);
    if (lang === 'BEMBA') {
      return {
        mode: '**OFFLINE MODE:** Nacilolesha ifya buumi ukufuma ku cache ya pamutima.',
        noMatch: '**OFFLINE MODE:** Nshakwata ifyakulondolola bwino pa cipusho ici. Nga ni cintu ca macitacita, yendeni ku cipatala icapalamine.',
        footer: '*AI yonse ikabwelela nga internet yakwelela.*',
      };
    }
    if (lang === 'LOZI') {
      return {
        mode: '**OFFLINE MODE:** Ni fumana litaba za buhali ku cache ya ka inthanete.',
        noMatch: '**OFFLINE MODE:** Ha ni fumani karabo ya swanela pa puzo ye. Haeba ni potlako, yenu kwa sipatela ya bukaufi.',
        footer: '*Mikgwa ya AI yohle izo bulela ha internet ifahela.*',
      };
    }
    if (lang === 'TONGA') {
      return {
        mode: '**OFFLINE MODE:** Ndili mukubona malwazi ku cache ya local.',
        noMatch: '**OFFLINE MODE:** Ta ndina kubona mpendulo iyanana kapati. Na ciindi cakasitakila, amuye ku cipatala cibukaufi.',
        footer: '*Mabombe a AI ayabuya nka internet yabuka.*',
      };
    }
    return {
      mode: '**OFFLINE MODE:** I found relevant information in local health knowledge.',
      noMatch: '**OFFLINE MODE:** I could not find a direct match. If this is urgent, go to the nearest clinic immediately.',
      footer: '*Full AI features return automatically when internet is back.*',
    };
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    offlineKnowledge.sync();
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const onDocClick = () => setLanguageMenuOpen(false);
    if (languageMenuOpen) {
      window.addEventListener('click', onDocClick);
    }
    return () => window.removeEventListener('click', onDocClick);
  }, [languageMenuOpen]);

  const playBase64Audio = (base64: string) => {
    if (!ttsEnabled || !base64) return;
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
    const audio = new Audio(`data:audio/mpeg;base64,${base64}`);
    audioPlayerRef.current = audio;
    audio.onplay = () => setIsSpeaking(true);
    audio.onended = () => setIsSpeaking(false);
    audio.play();
  };

  const send = async (audioBlob?: Blob) => {
    const textContent = input.trim();
    if (!textContent && !audioBlob) return;

    if (textContent) {
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', content: textContent, ts: new Date() }]);
      setInput('');
    }
    
    setLoading(true);
    setChatError('');
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    try {
      const token = localStorage.getItem('token');
      const langParam = toBackendLanguage(i18n.language);

      const history = messages
        .filter(m => m.id !== '0')
        .slice(-10)
        .map(m => ({ role: m.role, content: m.content }));

      if (isOffline) {
        const offlineCopy = getOfflineCopy(i18n.language);
        const matches = offlineKnowledge.search(textContent || '');
        let reply = '';
        if (matches.length > 0) {
          reply = `${offlineCopy.mode}\n\n` +
            matches.map(m => `### ${m.title}\n${m.content}`).join('\n\n') +
            `\n\n${offlineCopy.footer}`;
        } else {
          reply = `${offlineCopy.noMatch}`;
        }

        setTimeout(() => {
          setMessages(prev => [...prev, { id: `offline-${Date.now()}`, role: 'assistant', content: reply, ts: new Date() }]);
          setLoading(false);
        }, 500);
        return;
      }

      let res: Response;
      const controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      if (audioBlob) {
        const formData = new FormData();
        formData.append('audio', audioBlob, 'recording.webm');
        formData.append('language', langParam);
        formData.append('history', JSON.stringify(history));

        res = await fetch(`${API_URL}/ai/voice-full`, {
          method: 'POST',
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: formData,
          signal: controller.signal,
        });
      } else {
        res = await fetch(`${API_URL}/ai/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ message: textContent, language: langParam, history }),
          signal: controller.signal,
        });
      }
      if (timeoutId) clearTimeout(timeoutId);

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to get AI response.');
      }

      const data = await res.json();
      if (audioBlob && data.transcript) {
        setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', content: data.transcript, ts: new Date() }]);
      }
      const reply = data.response || 'I processed your request.';
      setMessages(prev => [...prev, { id: `a-${Date.now()}`, role: 'assistant', content: reply, ts: new Date() }]);
      if (data.audioBase64) {
        playBase64Audio(data.audioBase64);
      } else if (audioBlob && ttsEnabled) {
        setChatError('Voice reply unavailable for this response. Text is still available.');
      }
    } catch (err) {
      console.error('Chat error:', err);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setChatError(isAbort ? 'Request timed out. Please try again.' : (err instanceof Error ? err.message : 'Unable to complete your request right now.'));
      setMessages(prev => [...prev, { id: `err-${Date.now()}`, role: 'assistant', content: t('chat.errorConnect'), ts: new Date() }]);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setChatError('Microphone is not available in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (event) => { if (event.data.size > 0) audioChunksRef.current.push(event.data); };
      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        send(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };
      mediaRecorder.start();
      setListening(true);
      if (audioPlayerRef.current) audioPlayerRef.current.pause();
    } catch (err) {
      console.error('Error accessing microphone:', err);
      setChatError('Microphone access denied. Please allow microphone permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && listening) {
      mediaRecorderRef.current.stop();
      setListening(false);
    }
  };

  const clearChat = () => {
    setMessages([{
      id: Date.now().toString(),
      role: 'assistant',
      content: t('common.welcome'),
      ts: new Date(),
    }]);
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
    if (listening) stopRecording();
  };

  return (
    <div className="chat-page">
      <div className="chat-main">
        {/* Header */}
        <header className="chat-nav">
          <div className="chat-nav-left">
            <div className="ai-icon-box">
              <Bot size={20} color="var(--primary)" />
            </div>
            <div>
              <h1 className="nav-title">BwinoHealth Educator</h1>
              <p className="nav-status">
                <span className={`status-dot ${isOffline ? 'offline' : 'online'}`} />
                {isOffline ? 'Local Knowledge' : 'Cloud Intelligence Active'}
              </p>
            </div>
          </div>
          <div className="chat-nav-right">
            <div className="dropdown" onClick={(e) => e.stopPropagation()}>
              <button aria-haspopup="menu" aria-expanded={languageMenuOpen} aria-label="Choose language" className="nav-tool-btn" onClick={() => setLanguageMenuOpen((v) => !v)}>
                <Globe size={18} />
                <span>{languages.find(l => l.code === i18n.language)?.label}</span>
                <ChevronDown size={14} />
              </button>
              <div className="dropdown-content" role="menu" style={{ display: languageMenuOpen ? 'block' : 'none' }}>
                {languages.map(l => (
                  <button role="menuitem" key={l.code} onClick={() => { i18n.changeLanguage(l.code); setLanguageMenuOpen(false); }}>
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            <button aria-label="Clear conversation" onClick={clearChat} className="nav-tool-btn danger" title="Clear Conversation">
              <Trash2 size={18} />
            </button>
          </div>
        </header>

        {/* Messages Feed */}
        <div className="chat-feed" ref={scrollRef} aria-live="polite">
          {isOffline && (
            <div className="banner offline">
              <WifiOff size={16} /> 
              <span>Running in Offline Mode. Basic triage only.</span>
            </div>
          )}
          
          <div className="disclaimer-chip">
            <ShieldAlert size={14} />
            {t('common.disclaimer')}
          </div>

          {!user && !isOffline && (
            <div className="banner guest-banner">
              <span>You are chatting as a Guest. <strong>Create a free account</strong> to book video consultations with real Zambian doctors.</span>
              <button onClick={() => navigate('/register')} className="guest-register-btn">Sign Up Free</button>
            </div>
          )}

          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`msg-row ${msg.role}`}
              >
                {msg.role === 'assistant' && (
                  <div className="avatar bot"><Bot size={16} /></div>
                )}
                <div className={`bubble ${msg.role}`}>
                  {msg.role === 'assistant' ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.content}
                    </ReactMarkdown>
                  ) : (
                    msg.content
                  )}
                  <span className="msg-time">
                    {msg.ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                {msg.role === 'user' && (
                  <div className="avatar user"><User size={16} /></div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {loading && (
            <div className="msg-row assistant">
              <div className="avatar bot"><Bot size={16} /></div>
              <div className="bubble assistant thinking">
                <span className="dot" />
                <span className="dot" style={{ animationDelay: '0.2s' }} />
                <span className="dot" style={{ animationDelay: '0.4s' }} />
              </div>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="chat-input-zone">
          <div className="input-bar">
            {mode === 'text' ? (
              <>
                <button 
                  aria-label="Switch to voice mode"
                  className="icon-btn" 
                  onClick={() => setMode('voice')}
                  title="Switch to Voice"
                >
                  <Mic size={20} />
                </button>
                <input
                  aria-label="Type your message"
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !loading && send()}
                  placeholder={t('chat.placeholder')}
                />
                <button
                  aria-label="Send message"
                  onClick={() => send()}
                  disabled={!input.trim() || loading}
                  className={`send-circle ${input.trim() && !loading ? 'active' : ''}`}
                >
                  <Send size={18} />
                </button>
              </>
            ) : (
              <div className="voice-bar">
                <button aria-label="Switch to text mode" className="icon-btn active" onClick={() => setMode('text')}>
                  <MessageSquare size={20} color="var(--danger)" />
                </button>
                
                <div className="voice-viz">
                   {listening ? (
                     <div className="listening-pulse">
                        <div className="ring" />
                        <div className="ring" style={{ animationDelay: '0.5s' }} />
                        <span className="voice-text">Listening...</span>
                     </div>
                   ) : isSpeaking ? (
                     <span className="voice-text">AI is speaking...</span>
                   ) : (
                     <span className="voice-text">Tap Mic to start speaking</span>
                   )}
                </div>

                <button
                  aria-label={listening ? 'Stop recording' : 'Start recording'}
                  onClick={listening ? stopRecording : startRecording}
                  className={`mic-pill ${listening ? 'listening' : ''}`}
                >
                  {listening ? <Square size={20} /> : <Mic size={24} />}
                </button>
              </div>
            )}
          </div>
          
          <div className="input-extras">
             <div className="quick-langs">
               {languages.map((l) => (
                 <button
                   key={l.code}
                   className={`quick-lang ${i18n.language === l.code ? 'active' : ''}`}
                   aria-label={`Switch language to ${l.label}`}
                   onClick={() => i18n.changeLanguage(l.code)}
                 >
                   {l.label}
                 </button>
               ))}
             </div>
             <button 
              aria-label="Toggle audio output"
              className={`extra-toggle ${ttsEnabled ? 'active' : ''}`}
              onClick={() => setTtsEnabled(!ttsEnabled)}
             >
               {ttsEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
               <span>Audio Output {ttsEnabled ? 'On' : 'Off'}</span>
             </button>
          </div>
          {chatError && <p className="chat-error">{chatError}</p>}
        </div>
      </div>

      <style>{`
        .chat-page {
          height: calc(100vh - 64px);
          background: linear-gradient(180deg, #f5fff8 0%, #ffffff 38%);
          display: flex;
          justify-content: center;
        }

        .chat-main {
          width: 100%;
          max-width: 860px;
          display: flex;
          flex-direction: column;
          background: #ffffff;
          border-left: 1px solid #dcfce7;
          border-right: 1px solid #dcfce7;
          position: relative;
          box-shadow: 0 8px 24px rgba(22, 163, 74, 0.08);
        }

        /* Nav */
        .chat-nav {
          padding: 16px 24px;
          border-bottom: 1px solid #dcfce7;
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: rgba(255,255,255,0.92);
          backdrop-filter: blur(10px);
          z-index: 10;
        }

        .chat-nav-left { display: flex; gap: 12px; align-items: center; }
        .ai-icon-box {
          width: 40px; height: 40px; border-radius: var(--r-md);
          background: #ecfdf3;
          display: flex; align-items: center; justify-content: center;
        }
        .nav-title { font-size: 1rem; font-weight: 800; margin: 0; color: #14532d; }
        .nav-status { font-size: 0.75rem; color: #166534; margin: 2px 0 0; display: flex; align-items: center; gap: 6px; font-weight: 600; }
        .status-dot { width: 6px; height: 6px; border-radius: 50%; }
        .status-dot.online { background: var(--primary); box-shadow: 0 0 8px var(--primary); }
        .status-dot.offline { background: #f97316; }

        .chat-nav-right { display: flex; gap: 8px; align-items: center; }
        .nav-tool-btn {
          padding: 8px 12px; border-radius: var(--r-md); border: 1.5px solid #bbf7d0;
          display: flex; align-items: center; gap: 8px; font-size: 0.8rem; font-weight: 600;
          color: #166534; transition: all 0.2s;
          background: #ffffff;
        }
        .nav-tool-btn:hover { border-color: #16a34a; color: #14532d; background: #f0fdf4; }
        .nav-tool-btn.danger:hover { background: var(--danger-bg); border-color: var(--danger); color: var(--danger); }

        /* Dropdown */
        .dropdown { position: relative; display: inline-block; }
        .dropdown-content {
          display: none; position: absolute; right: 0; top: 100%; min-width: 140px;
          background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);
          box-shadow: var(--shadow-lg); z-index: 100; margin-top: 8px; overflow: hidden;
        }
        .dropdown-content button {
          width: 100%; padding: 10px 16px; text-align: left; font-size: 0.85rem; font-weight: 600;
          color: var(--text-muted); transition: 0.2s; border: none; background: none; cursor: pointer;
        }
        .dropdown-content button:hover { background: #f0fdf4; color: var(--primary); }

        /* Feed */
        .chat-feed {
          flex: 1; overflow-y: auto; padding: 24px;
          display: flex; flex-direction: column; gap: 24px;
          scroll-behavior: smooth;
        }
        .chat-feed::-webkit-scrollbar { width: 5px; }
        .chat-feed::-webkit-scrollbar-thumb { background: var(--gray-100); border-radius: 10px; }

        .banner {
          padding: 10px 16px; border-radius: var(--r-md); font-size: 0.8rem; font-weight: 600;
          display: flex; align-items: center; gap: 8px;
        }
        .banner.offline { background: #fff7ed; color: #c2410c; border: 1px solid #ffedd5; }
        .banner.guest-banner { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; display: flex; justify-content: space-between; flex-wrap: wrap; }
        .guest-register-btn { padding: 4px 12px; background: #16a34a; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 0.8rem; }

        .disclaimer-chip {
          align-self: center; background: #f0fdf4; color: #166534;
          padding: 6px 14px; border-radius: var(--r-full); font-size: 0.7rem; font-weight: 600;
          display: flex; align-items: center; gap: 8px; border: 1px solid #bbf7d0;
        }

        .msg-row { display: flex; gap: 12px; max-width: 85%; }
        .msg-row.user { align-self: flex-end; flex-direction: row; }
        .msg-row.assistant { align-self: flex-start; }

        .avatar {
          width: 32px; height: 32px; border-radius: 50%; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
        }
        .avatar.bot { background: var(--primary-light); color: var(--primary); }
        .avatar.user { background: var(--primary-light); color: var(--primary); }

        .bubble {
          padding: 14px 18px; border-radius: var(--r-lg); font-size: 0.9375rem; line-height: 1.6;
          position: relative; box-shadow: var(--shadow-xs);
        }
        .bubble.user { background: var(--primary); color: var(--white); border-top-right-radius: 4px; }
        .bubble.assistant { background: var(--white); border: 1px solid #d1fae5; color: #14532d; border-top-left-radius: 4px; box-shadow: 0 6px 16px rgba(22, 163, 74, 0.07); }
        
        .bubble p { margin-bottom: 12px; }
        .bubble p:last-child { margin-bottom: 0; }
        .bubble strong { font-weight: 700; color: inherit; }

        .msg-time { font-size: 0.65rem; opacity: 0.5; margin-top: 6px; display: block; }
        .bubble.user .msg-time { text-align: right; color: rgba(255,255,255,0.6); }

        /* Thinking animation */
        .bubble.thinking { display: flex; gap: 4px; align-items: center; padding: 12px 18px; }
        .bubble.thinking .dot { width: 6px; height: 6px; background: var(--primary); border-radius: 50%; animation: dotPulse 1.4s infinite; }
        @keyframes dotPulse { 0%, 100% { opacity: 0.3; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.1); } }

        /* Input Zone */
        .chat-input-zone {
          padding: 16px 24px 24px; background: #ffffff; border-top: 1px solid #dcfce7;
        }
        .input-bar {
          background: #f8fffb; border: 1.5px solid #bbf7d0;
          border-radius: 30px; padding: 6px 6px 6px 16px;
          display: flex; align-items: center; gap: 12px;
          transition: all 0.2s;
        }
        .input-bar:focus-within { border-color: var(--primary); background: var(--white); box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.15); }
        .input-bar input {
          flex: 1; border: none; background: none; outline: none; font-size: 0.95rem; color: #14532d; font-weight: 600;
        }
        .input-bar input::placeholder { color: #15803d; opacity: 0.75; }
        
        .icon-btn {
          width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
          color: #166534; cursor: pointer; transition: 0.2s;
        }
        .icon-btn:hover { background: #dcfce7; color: #14532d; }
        .icon-btn.active { background: var(--danger-bg); color: var(--danger); }

        .send-circle {
          width: 40px; height: 40px; border-radius: 50%; background: var(--gray-300);
          color: var(--white); display: flex; align-items: center; justify-content: center;
          transition: 0.3s;
        }
        .send-circle.active { background: var(--primary); cursor: pointer; }
        .send-circle.active:hover { transform: scale(1.05); }

        /* Voice Bar */
        .voice-bar { flex: 1; display: flex; align-items: center; gap: 16px; }
        .voice-viz { flex: 1; display: flex; justify-content: center; }
        .voice-text { font-size: 0.85rem; font-weight: 700; color: var(--primary); letter-spacing: 0.05em; text-transform: uppercase; }
        
        .mic-pill {
          width: 48px; height: 48px; border-radius: 50%; background: var(--primary); color: var(--white);
          display: flex; align-items: center; justify-content: center; box-shadow: var(--shadow-md);
        }
        .mic-pill.listening { background: var(--danger); animation: micPulse 2s infinite; }
        @keyframes micPulse { 0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.4); } 70% { box-shadow: 0 0 0 15px rgba(22, 163, 74, 0); } 100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); } }

        .input-extras { margin-top: 12px; display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
        .quick-langs { display: inline-flex; gap: 6px; background: #f0fdf4; border: 1px solid #bbf7d0; padding: 4px; border-radius: 999px; }
        .quick-lang { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; color: #166534; font-weight: 700; }
        .quick-lang.active { background: #16a34a; color: #fff; }
        .extra-toggle {
          display: flex; align-items: center; gap: 6px; font-size: 0.75rem; font-weight: 700;
          color: #166534; padding: 4px 12px; border-radius: var(--r-full); border: 1.5px solid #bbf7d0;
          transition: 0.2s;
          background: #ffffff;
        }
        .extra-toggle.active { color: var(--primary); border-color: var(--primary-light); background: var(--primary-light); }
        .chat-error {
          margin: 10px 4px 0;
          text-align: center;
          font-size: 0.8rem;
          color: #dc2626;
          font-weight: 700;
        }

        @media (max-width: 600px) {
          .chat-main { border: none; }
          .bubble { max-width: 100%; }
        }
      `}</style>
    </div>
  );
};

export default Chat;
