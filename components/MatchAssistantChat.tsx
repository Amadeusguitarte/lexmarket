'use client';
import { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, RotateCcw, X, Minimize2, Maximize2, ShieldCheck, ArrowRight } from 'lucide-react';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface MatchAssistantChatProps {
  mode?: 'card' | 'floating';
  title?: string;
  subtitle?: string;
  chips?: string[];
  userRole?: 'client' | 'lawyer';
  storageKey?: string;
  caseContext?: {
    caseTitle?: string;
    caseCategory?: string;
    caseSummary?: string;
  };
  onClose?: () => void;
  className?: string;
  isDockedLeft?: boolean;
}

const assistantMemoryCache = new Map<string, ChatMessage[]>();

function loadPersistedAssistantMessages(key: string): ChatMessage[] | null {
  const mem = assistantMemoryCache.get(key);
  if (mem && mem.length > 0) return mem;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every(
        (m: any) =>
          m &&
          typeof m.id === 'string' &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string'
      )
    ) {
      assistantMemoryCache.set(key, parsed);
      return parsed;
    }
  } catch {}
  return null;
}

function savePersistedAssistantMessages(key: string, msgs: ChatMessage[]) {
  const trimmed = msgs.slice(-40);
  assistantMemoryCache.set(key, trimmed);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(trimmed));
  } catch {}
}

const DEFAULT_CLIENT_CHIPS = [
  '¿Qué documentos necesito para mi caso?',
  '¿Cómo evalúo las propuestas de los abogados?',
  '¿Cómo funciona el pago protegido?',
  '¿Qué plazos legales aplican en Colombia?'
];

const DEFAULT_LAWYER_CHIPS = [
  'Estructurar propuesta de honorarios',
  'Términos procesales CGP / CPACA',
  'Borrador de poder y alcance de encargo',
  'Revisar caso y estrategia procesal'
];

export default function MatchAssistantChat({
  mode = 'card',
  title = '¿Tienes dudas jurídicas o sobre tu caso?',
  subtitle = 'Te oriento sobre leyes colombianas, trámites y evaluación de propuestas.',
  chips,
  userRole = 'client',
  storageKey,
  caseContext,
  onClose,
  className = '',
  isDockedLeft = false
}: MatchAssistantChatProps) {
  const isClient = userRole === 'client';
  const effectiveStorageKey = storageKey || `matchjuridico.assistant.v1.${userRole}`;
  const effectiveChips = chips && chips.length > 0 
    ? chips 
    : (isClient ? DEFAULT_CLIENT_CHIPS : DEFAULT_LAWYER_CHIPS);

  const initialWelcomeText = isClient
    ? '¡Hola! Soy **MatchAsistente**, tu copiloto de inteligencia jurídica en **MatchJurídico**.\n\nEstoy aquí para guiarte en lenguaje claro sobre cómo funciona la justicia en Colombia, tus derechos, trámites (como tutelas, derechos de petición o demandas) y cómo revisar con calma las propuestas de los abogados.\n\n¿En qué te puedo orientar hoy?'
    : 'Hola, colega. Soy **MatchAsistente**, tu copiloto de inteligencia jurídica especializado en el marco normativo colombiano (CGP, CST, CPACA, Código Civil y Comercial).\n\n¿En qué consulta procesal, estrategia de honorarios o análisis de caso requieres apoyo técnico hoy?';

  const makeWelcomeMessage = (): ChatMessage => ({
    id: 'welcome-msg',
    role: 'assistant',
    content: initialWelcomeText,
    createdAt: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    return loadPersistedAssistantMessages(effectiveStorageKey) || [makeWelcomeMessage()];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const timelineRef = useRef<HTMLDivElement>(null);

  // Sync persisted messages whenever they change
  useEffect(() => {
    if (messages.length > 0) {
      savePersistedAssistantMessages(effectiveStorageKey, messages);
    }
  }, [effectiveStorageKey, messages]);

  // Press Escape to minimize floating MatchAsistente
  useEffect(() => {
    if (mode !== 'floating' || minimized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.pdf-preview-backdrop, .editorial-modal-backdrop, .call-overlay-backdrop, dialog[open]')) {
        return;
      }
      e.preventDefault();
      setMinimized(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, minimized]);

  // Auto-scroll to bottom only after the user sends a message (keep initial welcome readable from top)
  useEffect(() => {
    if (timelineRef.current && (messages.length > 1 || loading)) {
      timelineRef.current.scrollTop = timelineRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendMessage = async (textToSend: string) => {
    const q = textToSend.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: 'user-' + Date.now(),
      role: 'user',
      content: q,
      createdAt: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      // Send conversation history up to last 8 messages
      const apiHistory = nextMessages.slice(-8).map(m => ({
        role: m.role,
        content: m.content
      }));

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          history: apiHistory,
          context: {
            role: userRole,
            ...(caseContext || {})
          }
        })
      });

      if (res.ok) {
        const data = await res.json();
        const reply = data.reply || 'No se obtuvo respuesta del asistente.';
        setMessages(prev => [
          ...prev,
          {
            id: 'bot-' + Date.now(),
            role: 'assistant',
            content: reply,
            createdAt: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      } else {
        throw new Error('API error');
      }
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: 'bot-' + Date.now(),
          role: 'assistant',
          content: 'En este momento no pude conectar con el servicio de asistencia. Por favor verifica tu conexión o compara los perfiles de los abogados en el directorio de MatchJurídico.',
          createdAt: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    const fresh = [
      {
        id: 'welcome-msg-' + Date.now(),
        role: 'assistant' as const,
        content: initialWelcomeText,
        createdAt: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
      }
    ];
    assistantMemoryCache.delete(effectiveStorageKey);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(effectiveStorageKey);
      } catch {}
    }
    setMessages(fresh);
    setInput('');
  };

  const renderFormattedText = (content: string) => {
    const rawLines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let currentParagraph: string[] = [];
    let currentList: string[] = [];

    const flushParagraph = (key: string) => {
      if (currentParagraph.length > 0) {
        elements.push(
          <p key={key} className="assistant-para">
            {currentParagraph.map((line, lIdx) => (
              <span key={lIdx}>
                {lIdx > 0 && <br />}
                {parseInlineStyles(line)}
              </span>
            ))}
          </p>
        );
        currentParagraph = [];
      }
    };

    const flushList = (key: string) => {
      if (currentList.length > 0) {
        elements.push(
          <ul key={key} className="assistant-content-list">
            {currentList.map((item, iIdx) => (
              <li key={iIdx} className="assistant-content-li">
                {parseInlineStyles(item)}
              </li>
            ))}
          </ul>
        );
        currentList = [];
      }
    };

    rawLines.forEach((line, idx) => {
      const trimmed = line.trim();

      if (!trimmed) {
        flushList(`list-${idx}`);
        flushParagraph(`para-${idx}`);
        return;
      }

      // Divider line: --- or *** or ___
      if (/^[-*_]{3,}$/.test(trimmed)) {
        flushList(`list-${idx}`);
        flushParagraph(`para-${idx}`);
        elements.push(<div key={`divider-${idx}`} className="assistant-content-divider" />);
        return;
      }

      // Heading: #, ##, ###, ####
      const headingMatch = trimmed.match(/^(#{1,5})\s+(.*)$/);
      if (headingMatch) {
        flushList(`list-${idx}`);
        flushParagraph(`para-${idx}`);
        const level = Math.min(5, Math.max(1, headingMatch[1].length));
        const text = headingMatch[2];
        elements.push(
          <h5 key={`heading-${idx}`} className={`assistant-content-h${level}`}>
            {parseInlineStyles(text)}
          </h5>
        );
        return;
      }

      // Bullet list items: - item, * item, • item, or 1. item
      const listMatch = trimmed.match(/^([-*•]|\d+\.)\s+(.*)$/);
      if (listMatch) {
        flushParagraph(`para-${idx}`);
        currentList.push(listMatch[2]);
        return;
      }

      if (currentList.length > 0) {
        flushList(`list-${idx}`);
      }

      currentParagraph.push(line);
    });

    flushList('list-end');
    flushParagraph('para-end');

    return elements;
  };

  const parseInlineStyles = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx}>{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  const isCard = mode === 'card';

  return (
    <div
      className={`match-assistant-card ${isCard ? 'match-assistant-card-chat' : 'match-assistant-floating-window'} ${minimized ? 'is-minimized' : ''} ${className}`}
      id={isCard ? 'match-asistente-box' : undefined}
      aria-label="Asistente de MatchJurídico"
      onClick={minimized ? () => setMinimized(false) : undefined}
    >
      {/* Header */}
      <div className="assistant-chat-header">
        <div className="assistant-brand-badge">
          <div className="assistant-avatar-pill">
            <Sparkles size={16} className="coral-icon" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className="assistant-name">MatchAsistente</span>
              <span className="assistant-card-badge">Inteligencia Jurídica</span>
            </div>
            {!isCard && (
              <span className="assistant-floating-subtitle">
                Copiloto con IA para Colombia
              </span>
            )}
          </div>
        </div>

        <div className="assistant-header-actions">
          {!isCard && (
            <button
              type="button"
              className="assistant-header-btn assistant-minimize-btn"
              onClick={(e) => {
                e.stopPropagation();
                setMinimized((m) => !m);
              }}
              title={minimized ? "Expandir asistente" : "Minimizar asistente"}
              aria-label={minimized ? "Expandir asistente" : "Minimizar asistente"}
            >
              {minimized ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
            </button>
          )}
          {!minimized && (
            <button
              type="button"
              className="assistant-header-btn"
              onClick={handleReset}
              title="Nueva consulta (limpiar chat)"
              aria-label="Nueva consulta"
            >
              <RotateCcw size={14} />
              <span style={{ fontSize: '11px' }}>Reiniciar</span>
            </button>
          )}
          {!isCard && onClose && (
            <button
              type="button"
              className="assistant-header-btn close-btn"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              title="Cerrar ventana"
              aria-label="Cerrar chat"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {!minimized && isCard && title && messages.length <= 1 && (
        <div className="assistant-card-lead">
          <h4 className="assistant-title">{title}</h4>
          {subtitle && <p className="assistant-sub">{subtitle}</p>}
        </div>
      )}

      {/* Chronological Chat Timeline */}
      {!minimized && (
        <div className="assistant-chat-timeline" ref={timelineRef}>
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`assistant-chat-row ${isUser ? 'user-row' : 'bot-row'}`}
            >
              {!isUser && (
                <div className="bot-avatar-circle" aria-hidden="true">
                  <Sparkles size={14} />
                </div>
              )}
              <div className={`assistant-bubble ${isUser ? 'user-bubble' : 'bot-bubble'}`}>
                <div className="assistant-bubble-body">
                  {renderFormattedText(msg.content)}
                </div>
                <div className="assistant-bubble-footer">
                  <span className="assistant-time">{msg.createdAt}</span>
                </div>
              </div>
            </div>
          );
        })}

        {/* Suggestion Chips (show when only welcome message is present) */}
        {messages.length <= 1 && effectiveChips.length > 0 && (
          <div className="assistant-chips-container">
            <span className="assistant-chips-label">Sugerencias rápidas:</span>
            <div className="assistant-chips-grid">
              {effectiveChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="assistant-chip-btn"
                  onClick={() => sendMessage(chip)}
                  disabled={loading}
                >
                  <span>{chip}</span>
                  <ArrowRight size={12} className="chip-arrow" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Typing indicator */}
        {loading && (
          <div className="assistant-chat-row bot-row typing-row">
            <div className="bot-avatar-circle" aria-hidden="true">
              <Sparkles size={14} />
            </div>
            <div className="assistant-bubble bot-bubble typing-bubble">
              <div className="assistant-typing-dots">
                <span />
                <span />
                <span />
              </div>
              <span className="typing-text">MatchAsistente está analizando tu consulta...</span>
            </div>
          </div>
        )}
      </div>
      )}

      {!minimized && (
        <form
          className="assistant-composer-form"
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
        >
          <input
            type="text"
            className="assistant-composer-input"
            placeholder="Escribe tu consulta jurídica aquí..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            autoFocus={!isCard}
          />
          <button
            type="submit"
            className="assistant-composer-send-btn"
            disabled={loading || !input.trim()}
            aria-label="Enviar mensaje a MatchAsistente"
            title="Enviar"
          >
            <Send size={15} />
          </button>
        </form>
      )}
    </div>
  );
}
