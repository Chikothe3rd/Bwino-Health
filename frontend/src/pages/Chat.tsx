import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Mic, User, Volume2, VolumeX, Trash2, Square, WifiOff, Globe, ChevronDown, MessageSquare, RotateCcw, Sparkles, Heart, Baby, Droplets, Thermometer, Info } from 'lucide-react';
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
  suggestions?: string[];
  isError?: boolean;
  failedQuery?: string;
}

const SESSION_KEY = 'bwino_chat_session';

const CONVERSATION_STARTERS = [
  { icon: <Thermometer size={20} />, label: 'Malaria Symptoms', query: 'What are the symptoms of malaria and how can I prevent it?' },
  { icon: <Baby size={20} />, label: 'Pregnancy Nutrition', query: 'I am pregnant, what foods should I eat for a healthy baby?' },
  { icon: <Droplets size={20} />, label: 'Cholera Prevention', query: 'How can I prevent cholera and what should I do if I get it?' },
  { icon: <Heart size={20} />, label: 'Child Health Guidance', query: 'My child has a fever and is not eating, what should I do?' },
];

const TOPIC_SUGGESTIONS: Record<string, string[]> = {
  malaria: ['What treatment is available for malaria?', 'How can I protect my children from malaria?', 'When should I go to the clinic for malaria?'],
  pregnan: ['What danger signs should I watch for?', 'How many clinic visits do I need?', 'What supplements should I take?'],
  cholera: ['How do I make safe drinking water?', 'What is ORS and how do I use it?', 'When is cholera an emergency?'],
  child: ['What vaccines does my child need?', 'How long should I breastfeed exclusively?', 'How do I know if my child is malnourished?'],
  fever: ['Should I go to the clinic for this fever?', 'How can I bring down a fever at home?', 'Could this fever be malaria?'],
  nutri: ['What foods are best for children under 5?', 'What is Vitamin A and why is it important?', 'How do I feed a sick child?'],
};

function getSuggestions(content: string): string[] {
  const lower = content.toLowerCase();
  for (const [keyword, suggestions] of Object.entries(TOPIC_SUGGESTIONS)) {
    if (lower.includes(keyword)) return suggestions.slice(0, 3);
  }
  return ['Tell me about malaria prevention', 'How do I book a doctor consultation?'];
}

const Chat: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Restore session from sessionStorage
  const loadSession = (): Message[] => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.map((m: any) => ({ ...m, ts: new Date(m.ts) }));
      }
    } catch { /* ignore */ }
    return [{
      id: '0',
      role: 'assistant',
      content: t('common.welcome'),
      ts: new Date(),
    }];
  };

  const [messages, setMessages] = useState<Message[]>(loadSession);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [mode, setMode] = useState<'text' | 'voice'>('text');
  const [chatError, setChatError] = useState('');
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const [sessionStart] = useState<Date>(new Date());

  const scrollRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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
        mode: '**OFFLINE:** Nacilolesha ifya buumi ukufuma ku cache ya pamutima.',
        noMatch: '**OFFLINE:** Nshakwata ifyakulondolola bwino pa cipusho ici. Nga ni cintu ca macitacita, yendeni ku cipatala icapalamine.',
        footer: '*AI yonse ikabwelela nga internet yakwelela.*',
      };
    }
    if (lang === 'LOZI') {
      return {
        mode: '**OFFLINE:** Ni fumana litaba za buhali ku cache ya ka inthanete.',
        noMatch: '**OFFLINE:** Ha ni fumani karabo ya swanela pa puzo ye. Haeba ni potlako, yenu kwa sipatela ya bukaufi.',
        footer: '*Mikgwa ya AI yohle izo bulela ha internet ifahela.*',
      };
    }
    if (lang === 'TONGA') {
      return {
        mode: '**OFFLINE:** Ndili mukubona malwazi ku cache ya local.',
        noMatch: '**OFFLINE:** Ta ndina kubona mpendulo iyanana kapati. Na ciindi cakasitakila, amuye ku cipatala cibukaufi.',
        footer: '*Mabombe a AI ayabuya nka internet yabuka.*',
      };
    }
    return {
      mode: '**OFFLINE:** I found relevant information in local health knowledge.',
      noMatch: '**OFFLINE:** I could not find a direct match. If this is urgent, go to the nearest clinic immediately.',
      footer: '*Full health search returns automatically when internet is back.*',
    };
  };

  // Persist messages to sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(messages));
    } catch { /* quota exceeded, ignore */ }
  }, [messages]);

  useEffect(() => {
    if (scrollRef.current) {
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current!.scrollHeight, behavior: 'smooth' });
      });
    }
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

  const messageCount = messages.filter(m => m.role === 'user').length;
  const showStarters = messages.length <= 1;

  const send = useCallback(async (audioBlob?: Blob, overrideText?: string) => {
    const textContent = overrideText || input.trim();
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
          setMessages(prev => [...prev, {
            id: `offline-${Date.now()}`,
            role: 'assistant',
            content: reply,
            ts: new Date(),
            suggestions: getSuggestions(reply),
          }]);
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
        throw new Error(errData.message || 'Failed to get response.');
      }

      const data = await res.json();
      if (audioBlob && data.transcript) {
        setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', content: data.transcript, ts: new Date() }]);
      }
      const reply = data.response || 'I processed your request.';
      setMessages(prev => [...prev, {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply,
        ts: new Date(),
        suggestions: getSuggestions(reply),
      }]);
      if (data.audioBase64) {
        playBase64Audio(data.audioBase64);
      } else if (audioBlob && ttsEnabled) {
        setChatError('Audio replay unavailable. Text response is active.');
      }
    } catch (err) {
      console.error('Chat error:', err);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const errorMessage = isAbort
        ? 'The request took too long. Our servers might be busy — please try again.'
        : (err instanceof Error ? err.message : 'Unable to complete your request right now.');
      setChatError(errorMessage);
      setMessages(prev => [...prev, {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: t('chat.errorConnect'),
        ts: new Date(),
        isError: true,
        failedQuery: textContent || undefined,
      }]);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      setLoading(false);
    }
  }, [input, messages, isOffline, i18n.language, ttsEnabled, t]);

  const handleRetry = (query: string) => {
    send(undefined, query);
  };

  const handleStarterClick = (query: string) => {
    setInput(query);
    setTimeout(() => send(undefined, query), 100);
  };

  const handleSuggestionClick = (suggestion: string) => {
    setInput(suggestion);
    setTimeout(() => send(undefined, suggestion), 100);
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
      setChatError('Microphone access denied. Please check microphone permissions.');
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
    sessionStorage.removeItem(SESSION_KEY);
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
    if (listening) stopRecording();
  };

  const getSessionDuration = () => {
    const diff = Math.floor((Date.now() - sessionStart.getTime()) / 60000);
    if (diff < 1) return 'Active';
    return `${diff} mins`;
  };

  return (
    <div className="chat-page">
      <div className="chat-main">
        {/* Header */}
        <header className="chat-nav">
          <div className="chat-nav-left">
            <div className="ai-icon-box">
              <Heart size={20} color="#2e7d32" fill="#2e7d32" />
            </div>
            <div>
              <h1 className="nav-title">BwinoHealth Care Guide</h1>
              <p className="nav-status">
                <span className={`status-dot ${isOffline ? 'offline' : 'online'}`} />
                {isOffline ? 'Offline health guidelines active' : 'Connected to BwinoHealth network'}
                {messageCount > 0 && <span className="msg-count-badge">{messageCount} visits · {getSessionDuration()}</span>}
              </p>
            </div>
          </div>
          <div className="chat-nav-right">
            <div className="dropdown" onClick={(e) => e.stopPropagation()}>
              <button aria-haspopup="menu" aria-expanded={languageMenuOpen} aria-label="Choose language" className="nav-tool-btn" onClick={() => setLanguageMenuOpen((v) => !v)}>
                <Globe size={16} />
                <span>{languages.find(l => l.code === i18n.language)?.label}</span>
                <ChevronDown size={12} />
              </button>
              <div className="dropdown-content" role="menu" style={{ display: languageMenuOpen ? 'block' : 'none' }}>
                {languages.map(l => (
                  <button role="menuitem" key={l.code} onClick={() => { i18n.changeLanguage(l.code); setLanguageMenuOpen(false); }}>
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            <button aria-label="Clear conversation" onClick={clearChat} className="nav-tool-btn clean" title="Restart Chat">
              <Trash2 size={16} />
            </button>
          </div>
        </header>

        {/* Messages Feed */}
        <div className="chat-feed" ref={scrollRef} aria-live="polite">
          {isOffline && (
            <div className="banner offline">
              <WifiOff size={15} />
              <span>Offline Mode: Providing guidance from local guidelines folder.</span>
            </div>
          )}

          <div className="disclaimer-chip">
            <Info size={14} style={{ flexShrink: 0 }} />
            <span>Friendly reminder: I am here to share health advice and educate. For clinical diagnoses, please book a consultation with our certified doctors.</span>
          </div>

          {!user && !isOffline && (
            <div className="banner guest-banner">
              <span>You are talking with BwinoHealth as a Guest. <strong>Register</strong> to set up appointments.</span>
              <button onClick={() => navigate('/register')} className="guest-register-btn">Join Us</button>
            </div>
          )}

          {/* Conversation Starters */}
          {showStarters && (
            <motion.div
              className="starters-grid"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
            >
              <div className="starters-header">
                <Sparkles size={14} color="#8d6e63" />
                <span>Select a topic to start our conversation:</span>
              </div>
              <div className="starters-cards">
                {CONVERSATION_STARTERS.map((starter, i) => (
                  <motion.button
                    key={i}
                    className="starter-card"
                    onClick={() => handleStarterClick(starter.query)}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.2 + i * 0.05 }}
                    whileHover={{ y: -2, borderColor: '#a5d6a7', boxShadow: '0 6px 16px rgba(46, 125, 50, 0.06)' }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="starter-icon">{starter.icon}</div>
                    <div className="starter-label-text">{starter.label}</div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`msg-row ${msg.role}`}
              >
                {msg.role === 'assistant' && (
                  <div className={`avatar bot ${msg.isError ? 'error' : ''}`}>
                    <Heart size={14} color="#fff" fill="#fff" />
                  </div>
                )}
                <div className={`bubble ${msg.role} ${msg.isError ? 'error-bubble' : ''}`}>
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
                  {msg.isError && msg.failedQuery && (
                    <button className="retry-btn" onClick={() => handleRetry(msg.failedQuery!)}>
                      <RotateCcw size={12} /> Retry
                    </button>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="avatar user"><User size={14} color="#fff" /></div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Quick Reply Suggestions */}
          {!loading && messages.length > 1 && messages[messages.length - 1]?.role === 'assistant' && messages[messages.length - 1]?.suggestions && (
            <motion.div
              className="suggestions-row"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              {messages[messages.length - 1].suggestions!.map((s, i) => (
                <button key={i} className="suggestion-chip" onClick={() => handleSuggestionClick(s)}>
                  {s}
                </button>
              ))}
            </motion.div>
          )}

          {loading && (
            <motion.div
              className="msg-row assistant"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="avatar bot"><Heart size={14} color="#fff" fill="#fff" /></div>
              <div className="bubble assistant thinking">
                <div className="thinking-content">
                  <div className="thinking-dots">
                    <span className="dot" />
                    <span className="dot" style={{ animationDelay: '0.2s' }} />
                    <span className="dot" style={{ animationDelay: '0.4s' }} />
                  </div>
                  <span className="thinking-label">Finding clinical health information...</span>
                </div>
              </div>
            </motion.div>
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
                  title="Speak to Guide"
                >
                  <Mic size={18} />
                </button>
                <input
                  ref={inputRef}
                  aria-label="Type your health question"
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !loading && send()}
                  placeholder="Ask a health or wellness query..."
                />
                <button
                  aria-label="Send query"
                  onClick={() => send()}
                  disabled={!input.trim() || loading}
                  className={`send-circle ${input.trim() && !loading ? 'active' : ''}`}
                >
                  <Send size={16} />
                </button>
              </>
            ) : (
              <div className="voice-bar">
                <button aria-label="Switch to text mode" className="icon-btn active" onClick={() => setMode('text')}>
                  <MessageSquare size={18} />
                </button>

                <div className="voice-viz">
                   {listening ? (
                     <div className="listening-pulse">
                        <div className="ring" />
                        <div className="ring" style={{ animationDelay: '0.5s' }} />
                        <span className="voice-text">Care Guide is listening...</span>
                     </div>
                   ) : isSpeaking ? (
                     <span className="voice-text">Playing guidance audio...</span>
                   ) : (
                     <span className="voice-text">Tap Mic to start speaking</span>
                   )}
                </div>

                <button
                  aria-label={listening ? 'Stop recording' : 'Start recording'}
                  onClick={listening ? stopRecording : startRecording}
                  className={`mic-pill ${listening ? 'listening' : ''}`}
                >
                  {listening ? <Square size={18} /> : <Mic size={20} />}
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
               {ttsEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
               <span>Voice Out {ttsEnabled ? 'On' : 'Off'}</span>
             </button>
          </div>
          {chatError && (
            <motion.p
              className="chat-error"
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {chatError}
            </motion.p>
          )}
        </div>
      </div>

      <style>{`
        .chat-page {
          height: calc(100vh - 64px);
          background: #faf8f5;
          display: flex;
          justify-content: center;
          align-items: stretch;
        }

        .chat-main {
          width: 100%;
          max-width: 800px;
          display: flex;
          flex-direction: column;
          background: #ffffff;
          border-left: 1px solid #ebdcc5;
          border-right: 1px solid #ebdcc5;
          position: relative;
          box-shadow: 0 12px 36px rgba(141, 110, 99, 0.04);
        }

        /* Nav */
        .chat-nav {
          padding: 18px 24px;
          border-bottom: 1px solid #ebdcc5;
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: #ffffff;
          z-index: 10;
        }

        .chat-nav-left { display: flex; gap: 14px; align-items: center; }
        .ai-icon-box {
          width: 38px; height: 38px; border-radius: 12px;
          background: #e8f5e9;
          display: flex; align-items: center; justify-content: center;
          border: 1px solid #c8e6c9;
        }
        .nav-title { font-size: 1.05rem; font-weight: 800; margin: 0; color: #2e7d32; letter-spacing: -0.2px; }
        .nav-status { font-size: 0.75rem; color: #616161; margin: 3px 0 0; display: flex; align-items: center; gap: 6px; font-weight: 550; flex-wrap: wrap; }
        .status-dot { width: 7px; height: 7px; border-radius: 50%; }
        .status-dot.online { background: #2e7d32; box-shadow: 0 0 6px #81c784; }
        .status-dot.offline { background: #b0bec5; }
        .msg-count-badge {
          background: #f7f4ee; border: 1px solid #ebdcc5; padding: 2px 8px;
          border-radius: 999px; font-size: 0.65rem; font-weight: 700; color: #8d6e63;
          margin-left: 4px;
        }

        .chat-nav-right { display: flex; gap: 10px; align-items: center; }
        .nav-tool-btn {
          padding: 8px 14px; border-radius: 10px; border: 1.5px solid #ebdcc5;
          display: flex; align-items: center; gap: 6px; font-size: 0.8rem; font-weight: 700;
          color: #8d6e63; transition: all 0.2s;
          background: #ffffff;
        }
        .nav-tool-btn:hover { border-color: #8d6e63; color: #5d4037; background: #faf8f5; }
        .nav-tool-btn.clean:hover { background: #efebe9; border-color: #8d6e63; color: #5d4037; }

        /* Dropdown */
        .dropdown { position: relative; display: inline-block; }
        .dropdown-content {
          display: none; position: absolute; right: 0; top: 100%; min-width: 140px;
          background: #ffffff; border: 1px solid #ebdcc5; border-radius: 12px;
          box-shadow: 0 8px 20px rgba(141,110,99,0.08); z-index: 100; margin-top: 8px; overflow: hidden;
        }
        .dropdown-content button {
          width: 100%; padding: 10px 16px; text-align: left; font-size: 0.85rem; font-weight: 600;
          color: #5d4037; transition: 0.2s; border: none; background: none; cursor: pointer;
        }
        .dropdown-content button:hover { background: #faf8f5; color: #2e7d32; }

        /* Feed */
        .chat-feed {
          flex: 1; overflow-y: auto; padding: 24px;
          display: flex; flex-direction: column; gap: 24px;
          background: #fffdfb;
        }
        .chat-feed::-webkit-scrollbar { width: 6px; }
        .chat-feed::-webkit-scrollbar-thumb { background: #e8e5df; border-radius: 10px; }

        .banner {
          padding: 12px 16px; border-radius: 12px; font-size: 0.82rem; font-weight: 650;
          display: flex; align-items: center; gap: 8px;
        }
        .banner.offline { background: #f5f5f5; color: #5f6368; border: 1px solid #e0e0e0; }
        .banner.guest-banner { background: #fdfaf6; color: #8d6e63; border: 1px solid #ebdcc5; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
        .guest-register-btn { padding: 6px 14px; background: #8d6e63; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 0.78rem; transition: background 0.2s; }
        .guest-register-btn:hover { background: #705246; }

        .disclaimer-chip {
          align-self: center; background: #fcfaf7; color: #6d4c41;
          padding: 10px 16px; border-radius: 14px; font-size: 0.78rem; font-weight: 550;
          display: flex; align-items: flex-start; gap: 10px; border: 1.5px solid #ebdcc5;
          line-height: 1.4; max-width: 90%;
        }

        /* Conversation Starters */
        .starters-grid {
          display: flex; flex-direction: column; gap: 14px;
          padding: 8px 0; margin-top: 8px;
        }
        .starters-header {
          display: flex; align-items: center; gap: 6px;
          font-size: 0.82rem; font-weight: 700; color: #8d6e63;
          padding: 0 4px;
        }
        .starters-cards {
          display: grid; grid-template-columns: 1fr 1fr; gap: 12px;
        }
        .starter-card {
          display: flex; align-items: center; gap: 12px;
          padding: 18px 20px; border-radius: 16px;
          background: #ffffff;
          border: 1.5px solid #ebdcc5;
          cursor: pointer; transition: all 0.25s;
          text-align: left;
        }
        .starter-card:hover {
          background: #faf8f5;
        }
        .starter-label-text {
          font-size: 0.88rem; font-weight: 700; color: #5d4037;
          line-height: 1.3;
        }
        .starter-icon {
          width: 38px; height: 38px; border-radius: 10px;
          background: #f7f4ee; border: 1px solid #ebdcc5;
          color: #8d6e63; display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }

        /* Suggestion Chips */
        .suggestions-row {
          display: flex; flex-wrap: wrap; gap: 8px;
          padding: 0 48px;
        }
        .suggestion-chip {
          padding: 8px 16px; border-radius: 999px;
          background: #ffffff; border: 1.5px solid #ebdcc5;
          color: #8d6e63; font-size: 0.8rem; font-weight: 700;
          cursor: pointer; transition: all 0.2s;
          line-height: 1.3; text-align: left;
        }
        .suggestion-chip:hover {
          background: #f7f4ee; border-color: #8d6e63;
          transform: translateY(-1px);
        }

        .msg-row { display: flex; gap: 12px; max-width: 88%; }
        .msg-row.user { align-self: flex-end; flex-direction: row; }
        .msg-row.assistant { align-self: flex-start; }

        .avatar {
          width: 32px; height: 32px; border-radius: 50%; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
        }
        .avatar.bot { background: #2e7d32; color: #ffffff; }
        .avatar.bot.error { background: #d32f2f; }
        .avatar.user { background: #d4825d; color: #ffffff; }

        .bubble {
          padding: 14px 18px; border-radius: 18px; font-size: 0.92rem; line-height: 1.55;
          position: relative; box-shadow: 0 2px 6px rgba(141, 110, 99, 0.02);
        }
        .bubble.user { background: #d4825d; color: #ffffff; border-top-right-radius: 4px; }
        .bubble.assistant { background: #ffffff; border: 1.5px solid #ebdcc5; color: #3e2723; border-top-left-radius: 4px; }
        .bubble.error-bubble { border-color: #ffcdd2; background: #ffe5e5; color: #c62828; }

        .bubble p { margin-bottom: 12px; }
        .bubble p:last-child { margin-bottom: 0; }
        .bubble strong { font-weight: 800; color: inherit; }

        .msg-time { font-size: 0.65rem; opacity: 0.55; margin-top: 6px; display: block; }
        .bubble.user .msg-time { text-align: right; color: rgba(255,255,255,0.7); }
        .bubble.assistant .msg-time { color: #8d6e63; }

        /* Retry button */
        .retry-btn {
          display: inline-flex; align-items: center; gap: 4px;
          margin-top: 8px; padding: 6px 12px; border-radius: 8px;
          background: #ffcdd2; color: #c62828;
          font-size: 0.75rem; font-weight: 700;
          cursor: pointer; transition: all 0.2s;
          border: 1px solid #ef9a9a;
        }
        .retry-btn:hover { background: #ef9a9a; }

        /* Thinking animation */
        .bubble.thinking { padding: 14px 18px; }
        .thinking-content {
          display: flex; flex-direction: column; gap: 6px;
        }
        .thinking-dots {
          display: flex; gap: 4px; align-items: center;
        }
        .thinking-dots .dot {
          width: 6px; height: 6px; background: #2e7d32;
          border-radius: 50%; animation: dotPulse 1.4s infinite;
        }
        .thinking-label {
          font-size: 0.75rem; color: #2e7d32; font-weight: 600;
          font-style: italic;
        }
        @keyframes dotPulse { 0%, 100% { opacity: 0.3; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.1); } }

        /* Input Zone */
        .chat-input-zone {
          padding: 16px 24px 24px; background: #ffffff; border-top: 1px solid #ebdcc5;
        }
        .input-bar {
          background: #faf8f5; border: 1.5px solid #ebdcc5;
          border-radius: 28px; padding: 6px 6px 6px 16px;
          display: flex; align-items: center; gap: 12px;
          transition: all 0.2s;
        }
        .input-bar:focus-within { border-color: #8d6e63; background: #ffffff; box-shadow: 0 0 0 3px rgba(141, 110, 99, 0.08); }
        .input-bar input {
          flex: 1; border: none; background: none; outline: none; font-size: 0.95rem; color: #5d4037; font-weight: 600;
        }
        .input-bar input::placeholder { color: #8d6e63; opacity: 0.75; }

        .icon-btn {
          width: 38px; height: 38px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
          color: #8d6e63; cursor: pointer; transition: 0.2s;
        }
        .icon-btn:hover { background: #faf8f5; color: #5d4037; }
        .icon-btn.active { background: #ffe5e5; color: #d32f2f; }

        .send-circle {
          width: 38px; height: 38px; border-radius: 50%; background: #e0e0e0;
          color: #ffffff; display: flex; align-items: center; justify-content: center;
          transition: 0.3s;
        }
        .send-circle.active { background: #2e7d32; cursor: pointer; }
        .send-circle.active:hover { transform: scale(1.05); }

        /* Voice Bar */
        .voice-bar { flex: 1; display: flex; align-items: center; gap: 16px; }
        .voice-viz { flex: 1; display: flex; justify-content: center; }
        .voice-text { font-size: 0.8rem; font-weight: 700; color: #2e7d32; letter-spacing: 0.05em; text-transform: uppercase; }

        .listening-pulse { position: relative; display: flex; align-items: center; justify-content: center; }
        .listening-pulse .ring {
          position: absolute; width: 56px; height: 56px; border-radius: 50%;
          border: 2px solid #d32f2f; opacity: 0;
          animation: listenRing 2s infinite;
        }
        @keyframes listenRing {
          0% { transform: scale(0.5); opacity: 0.8; }
          100% { transform: scale(1.5); opacity: 0; }
        }

        .mic-pill {
          width: 44px; height: 44px; border-radius: 50%; background: #2e7d32; color: #ffffff;
          display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(46, 125, 50, 0.15);
        }
        .mic-pill.listening { background: #d32f2f; animation: micPulse 2s infinite; }
        @keyframes micPulse { 0% { box-shadow: 0 0 0 0 rgba(211, 47, 47, 0.4); } 70% { box-shadow: 0 0 0 12px rgba(211, 47, 47, 0); } 100% { box-shadow: 0 0 0 0 rgba(211, 47, 47, 0); } }

        .input-extras { margin-top: 12px; display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
        .quick-langs { display: inline-flex; gap: 6px; background: #faf8f5; border: 1px solid #ebdcc5; padding: 4px; border-radius: 999px; }
        .quick-lang { padding: 4px 12px; border-radius: 999px; font-size: 0.72rem; color: #8d6e63; font-weight: 700; }
        .quick-lang.active { background: #2e7d32; color: #ffffff; }
        .extra-toggle {
          display: flex; align-items: center; gap: 6px; font-size: 0.75rem; font-weight: 700;
          color: #8d6e63; padding: 4px 12px; border-radius: 999px; border: 1.5px solid #ebdcc5;
          transition: 0.2s;
          background: #ffffff;
        }
        .extra-toggle.active { color: #2e7d32; border-color: #c8e6c9; background: #e8f5e9; }
        .chat-error {
          margin: 10px 4px 0;
          text-align: center;
          font-size: 0.8rem;
          color: #c62828;
          font-weight: 700;
        }

        @media (max-width: 600px) {
          .chat-main { border: none; }
          .bubble { max-width: 100%; }
          .starters-cards { grid-template-columns: 1fr; }
          .suggestions-row { padding: 0 16px; }
        }
      `}</style>
    </div>
  );
};

export default Chat;
