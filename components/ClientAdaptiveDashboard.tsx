'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  ArrowRight,
  FileText,
  Check,
  Users,
  MessageCircle,
  FolderOpen,
  Clock,
  Star,
  CheckCircle2,
  MoreVertical,
  ShieldCheck,
  Sparkles,
  BookOpen,
  Zap,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  HelpCircle,
} from 'lucide-react';
import type { Row } from './Forms';
import Avatar from './Avatar';
import { api, browserDB } from '@/lib/browser';
import { BLOG_ARTICLES } from '@/lib/blog';

export type DashboardMode = 'draft' | 'published' | 'empty' | 'in_progress';
type NavTarget = 'welcome' | 'messages' | 'cases' | 'documents' | 'profile';

interface ClientAdaptiveDashboardProps {
  loading?: boolean;
  user: {
    id: string;
    name: string;
    email?: string;
    avatar_url?: string;
  };
  items: Row[];
  draftCase?: {
    title?: string;
    category?: string;
    city?: string;
    summary?: string;
    stage?: string;
  } | null;
  onOpenCase: (caseId: string) => void;
  onContinueDraft: () => void;
  onCreateCase: () => void;
  onNavigate: (view: NavTarget) => void;
  onOpenChat?: (caseId: string, lawyerId: string) => void;
  onExploreDirectory?: (opts?: { search?: string; category?: string; lawyerId?: string }) => void;
  onOpenAssistant?: () => void;
}

interface RealLawyer {
  id: string;
  name: string;
  avatar_url?: string | null;
  city?: string;
  bio?: string;
  specialties?: string[];
  years_of_experience?: number;
  rating?: number;
  review_count?: number;
  is_demo?: boolean;
}

const CATEGORIES = [
  'Derecho civil',
  'Arrendamientos',
  'Derecho laboral',
  'Familia',
  'Contratos',
  'Vivienda',
  'Herencias',
];

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Reciente';
  try {
    const diff = Date.now() - new Date(iso).getTime();
    if (isNaN(diff) || diff < 0) return 'Ahora';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return mins <= 1 ? 'Hace un momento' : `Hace ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Hace ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `Hace ${days} d`;
    return new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  } catch {
    return 'Reciente';
  }
}

function formatMoney(n?: number): string {
  if (typeof n !== 'number' || isNaN(n)) return '';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(n);
}

let cachedClientLawyers: RealLawyer[] | null = null;

export default function ClientAdaptiveDashboard({
  loading,
  user,
  items,
  draftCase,
  onOpenCase,
  onContinueDraft,
  onCreateCase,
  onNavigate,
  onOpenChat,
  onExploreDirectory,
  onOpenAssistant,
}: ClientAdaptiveDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [lawyers, setLawyers] = useState<RealLawyer[]>(() => {
    if (cachedClientLawyers) return cachedClientLawyers;
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem('lexmarket.client_lawyers.v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            cachedClientLawyers = parsed;
            return parsed;
          }
        }
      } catch {}
    }
    return [];
  });
  const [lawyersLoaded, setLawyersLoaded] = useState(() => cachedClientLawyers !== null);
  const [notifications, setNotifications] = useState<Row[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem('lexmarket.client_notifs.v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });

  useEffect(() => {
    let active = true;
    fetch('/api/professionals?real_only=true')
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.items) ? data.items : [];
        cachedClientLawyers = list;
        setLawyers(list);
        setLawyersLoaded(true);
        try {
          sessionStorage.setItem('lexmarket.client_lawyers.v1', JSON.stringify(list));
        } catch {}
      })
      .catch(() => {
        if (active) setLawyersLoaded(true);
      });

    if (browserDB()) {
      api('notifications')
        .then((d) => {
          if (active && Array.isArray(d?.items)) {
            const list = d.items.slice(0, 12);
            setNotifications(list);
            try {
              sessionStorage.setItem('lexmarket.client_notifs.v1', JSON.stringify(list));
            } catch {}
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const inProgressCase = items.find(
    (c) => c.status === 'engaged' || c.status === 'in_progress'
  );
  const publishedCase = items.find((c) => c.status === 'published' || c.status === 'review');
  const draftItem = items.find((c) => c.status === 'draft');
  const hasLocalDraft = !!(draftCase?.title || draftCase?.summary);
  const activeDraft = draftItem || (hasLocalDraft ? draftCase : null);

  let activeMode: DashboardMode = 'empty';
  if (inProgressCase) activeMode = 'in_progress';
  else if (publishedCase) activeMode = 'published';
  else if (activeDraft) activeMode = 'draft';
  else activeMode = 'empty';

  const activeCase = inProgressCase || publishedCase || draftItem || null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (onExploreDirectory) {
      onExploreDirectory({ search: q });
    } else if (typeof window !== 'undefined') {
      window.location.href = q ? `/abogados?search=${encodeURIComponent(q)}` : '/abogados';
    } else {
      onNavigate('cases');
    }
  };

  const handleCategoryClick = (cat?: string) => {
    if (onExploreDirectory) {
      onExploreDirectory({ category: cat || '' });
    } else if (typeof window !== 'undefined') {
      window.location.href = cat ? `/abogados?category=${encodeURIComponent(cat)}` : '/abogados';
    } else {
      onNavigate('cases');
    }
  };

  // Merge and group real notifications + case events (collapse repeated "Tienes un mensaje nuevo", max 3 items)
  const rawActivity: Array<{ id: string; title: string; detail: string; time: string; caseId?: string; kind?: string }> = [
    ...notifications.map((n) => ({
      id: 'notif-' + n.id,
      title: n.title || 'Actualización de tu espacio',
      detail:
        n.kind === 'message'
          ? 'Nuevo mensaje en tu conversación'
          : n.kind === 'proposal'
          ? 'Recibiste una propuesta profesional'
          : 'Novedad en tu caso',
      time: formatRelativeTime(n.created_at),
      caseId: n.case_id,
      kind: n.kind,
    })),
    ...(Array.isArray(activeCase?.recent_events)
      ? activeCase.recent_events.map((ev: Row) => ({
          id: 'evt-' + ev.id,
          title: ev.title || 'Actualización del caso',
          detail: ev.detail || activeCase.title || '',
          time: formatRelativeTime(ev.created_at),
          caseId: activeCase.id,
          kind: 'event',
        }))
      : []),
  ];

  const realActivity: Array<{ id: string; title: string; detail: string; time: string; caseId?: string; kind?: string }> = [];
  const groupedIndex = new Map<string, number>();
  const groupedCounts = new Map<string, number>();
  for (const item of rawActivity) {
    const groupKey = `${item.kind || 'other'}::${item.caseId || ''}::${item.title.trim().toLowerCase()}`;
    const existingIdx = groupedIndex.get(groupKey);
    if (existingIdx !== undefined) {
      const nextCount = (groupedCounts.get(groupKey) || 1) + 1;
      groupedCounts.set(groupKey, nextCount);
      const isMsg = item.kind === 'message' || item.title.toLowerCase().includes('mensaje');
      realActivity[existingIdx] = {
        ...realActivity[existingIdx],
        title: isMsg ? `${nextCount} mensajes nuevos` : `${item.title} (${nextCount})`,
      };
    } else if (realActivity.length < 3) {
      groupedIndex.set(groupKey, realActivity.length);
      groupedCounts.set(groupKey, 1);
      realActivity.push(item);
    }
  }

  const firstName = (user?.name || '').trim().split(/\s+/)[0] || '';
  const activeSubtitle = 'Consulta el estado de tu caso y conecta con especialistas.';

  const greetingBlock = (
    <div className="client-active-greeting">
      <span className="mj-rubro">Mi expediente</span>
      <h1>{firstName ? `Hola, ${firstName}` : 'Tu espacio legal'}</h1>
      <p>{activeSubtitle}</p>
    </div>
  );

  return (
    <div className={`client-landing-root mode-${activeMode}`}>
      {/* 1. HERO BANNER (New Users only — active users get unified colonnade frame enclosing greeting + case card) */}
      {activeMode === 'empty' && (
        <section className="client-hero-banner mj-portada" aria-label="Búsqueda y bienvenida">
          <div className="hero-content-left">
            <span className="mj-rubro">Directorio jurídico</span>
            <h1 className="hero-headline">¿En qué podemos <em>ayudarte hoy?</em></h1>

            <form className="hero-search-wrapper" onSubmit={handleSearch} role="search">
              <Search size={18} className="hero-search-icon" />
              <input
                type="text"
                className="hero-search-input"
                placeholder="Especialidad o ciudad…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Buscar abogados, especialidades o temas legales"
              />
              <button type="submit" className="hero-search-submit" aria-label="Buscar">
                <ArrowRight size={17} />
              </button>
            </form>

            <div className="hero-category-chips">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="hero-cat-chip"
                  onClick={() => handleCategoryClick(cat)}
                >
                  {cat}
                </button>
              ))}
              <button
                type="button"
                className="hero-cat-chip view-all-chip"
                onClick={() => handleCategoryClick()}
              >
                Ver todas →
              </button>
            </div>
          </div>

        </section>
      )}

      {/* 2. ADAPTIVE REAL CONTENT */}
      {activeMode === 'empty' && (
        <EmptyStateArea
          lawyers={lawyers}
          lawyersLoaded={lawyersLoaded}
          activity={realActivity}
          onCreateCase={onCreateCase}
          onOpenCase={onOpenCase}
          onNavigate={onNavigate}
          onExploreDirectory={onExploreDirectory}
          onOpenAssistant={onOpenAssistant}
        />
      )}

      {activeMode === 'draft' && (
        <DraftStateArea
          greeting={greetingBlock}
          draft={activeDraft}
          draftItem={draftItem}
          lawyers={lawyers}
          lawyersLoaded={lawyersLoaded}
          activity={realActivity}
          onContinueDraft={draftItem ? () => onOpenCase(draftItem.id) : onContinueDraft}
          onOpenCase={onOpenCase}
          onNavigate={onNavigate}
          onExploreDirectory={onExploreDirectory}
        />
      )}

      {activeMode === 'published' && (
        <PublishedStateArea
          greeting={greetingBlock}
          publishedCase={publishedCase || items[0] || null}
          lawyers={lawyers}
          lawyersLoaded={lawyersLoaded}
          activity={realActivity}
          onOpenCase={onOpenCase}
          onNavigate={onNavigate}
          onOpenChat={onOpenChat}
          onExploreDirectory={onExploreDirectory}
          onOpenAssistant={onOpenAssistant}
        />
      )}

      {activeMode === 'in_progress' && (
        <InProgressStateArea
          greeting={greetingBlock}
          inProgressCase={inProgressCase || items[0] || null}
          activity={realActivity}
          onOpenCase={onOpenCase}
          onNavigate={onNavigate}
          onOpenChat={onOpenChat}
          onExploreDirectory={onExploreDirectory}
          onOpenAssistant={onOpenAssistant}
        />
      )}

      <section className="client-workspace-footer" role="contentinfo" aria-label="Pie de página del espacio">
        <div className="cwf-grid">
          <div className="cwf-brand-col">
            <div className="cwf-logo">
              Match<span>Jurídico</span><span className="brand-dot">.</span>
            </div>
            <p className="cwf-tagline">
              Conexión jurídica confidencial con especialistas verificados en Colombia.
            </p>
            <span className="cwf-verified-note">
              <ShieldCheck size={14} /> Validación activa ante el Consejo Superior de la Judicatura
            </span>
          </div>

          <div className="cwf-col">
            <h4>Plataforma</h4>
            <ul>
              <li>
                <button type="button" onClick={() => onNavigate('cases')}>
                  Mis casos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (onExploreDirectory) onExploreDirectory();
                    else if (typeof window !== 'undefined') window.location.href = '/abogados';
                  }}
                >
                  Explorar abogados
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('messages')}>
                  Mensajes
                </button>
              </li>
            </ul>
          </div>

          <div className="cwf-col">
            <h4>Recursos</h4>
            <ul>
              <li>
                <Link href="/blog">Blog jurídico</Link>
              </li>
              <li>
                <Link href="/como-funciona">Cómo funciona</Link>
              </li>
              {onOpenAssistant && (
                <li>
                  <button type="button" onClick={onOpenAssistant}>
                    MatchAsistente IA
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div className="cwf-col">
            <h4>Confianza</h4>
            <ul>
              <li>
                <Link href="/privacidad">Política de privacidad</Link>
              </li>
              <li>
                <Link href="/para-abogados">Para abogados</Link>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('profile')}>
                  Mi cuenta y perfil
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="cwf-bottom">
          <span>© {new Date().getFullYear()} MatchJurídico · Colombia</span>
          <span>Tu información y documentos se protegen bajo confidencialidad</span>
        </div>
      </section>
    </div>
  );
}

/* =========================================================================================
 * OPTION 1: Usuario nuevo (sin casos)
 * ========================================================================================= */
function EmptyStateArea({
  lawyers,
  lawyersLoaded,
  activity,
  onCreateCase,
  onOpenCase,
  onNavigate,
  onExploreDirectory,
  onOpenAssistant,
}: {
  lawyers: RealLawyer[];
  lawyersLoaded: boolean;
  activity: Array<{ id: string; title: string; detail: string; time: string; caseId?: string }>;
  onCreateCase: () => void;
  onOpenCase: (id: string) => void;
  onNavigate: (view: NavTarget) => void;
  onExploreDirectory?: (opts?: { search?: string; category?: string; lawyerId?: string }) => void;
  onOpenAssistant?: () => void;
}) {
  return (
    <>
      <div className="landing-status-split-row">
        <div className="landing-status-box status-empty-box">
          <div className="status-box-main">
            <div className="status-box-copy">
              <span className="mj-rubro">Primer paso</span>
              <h2 className="status-box-headline">Cuéntanos tu caso</h2>
              <p className="status-box-desc">
                Escribe lo que pasó. Te ayudamos a organizar el relato y tú decides qué compartir.
              </p>
              <button type="button" className="button button-burgundy" onClick={onCreateCase}>
                Empezar mi caso →
              </button>
            </div>
          </div>
          <div className="status-box-art">
            <img src="/despacho/carpeta.svg" alt="" className="status-art-img" />
          </div>
        </div>

        <RealActivityBox activity={activity} onOpenCase={onOpenCase} onNavigate={onNavigate} emptyMode />
      </div>

      <div className="lawyers-assistant-split-row">
        <div className="lawyers-column-content">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Abogados destacados</h3>
              <p className="section-subtitle">
                Profesionales verificados con tarjeta profesional activa en Colombia.
              </p>
            </div>
            <button
              type="button"
              className="section-link-button"
              onClick={() => {
                if (onExploreDirectory) onExploreDirectory();
                else if (typeof window !== 'undefined') window.location.href = '/abogados';
                else onNavigate('cases');
              }}
            >
              Ver todos los abogados →
            </button>
          </div>

          <RealLawyersGrid
            lawyers={lawyers}
            loaded={lawyersLoaded}
            limit={3}
            onCreateCase={onCreateCase}
            onExploreDirectory={onExploreDirectory}
          />

          <ResourcesSection count={4} />
        </div>

        <div className="assistant-column-content">
          <AssistantQuickCard
            title="¿En qué necesitas ayuda?"
            subtitle="Oriéntate antes de dar el primer paso"
            prompts={[
              '¿Cómo empiezo un caso sin exponer mis datos?',
              '¿Qué documentos conviene reunir primero?',
              '¿Cómo funcionan las propuestas de abogados?',
            ]}
            onOpenAssistant={onOpenAssistant}
          />
        </div>
      </div>
    </>
  );
}

/* =========================================================================================
 * OPTION 2: Borrador en progreso
 * ========================================================================================= */
function DraftStateArea({
  greeting,
  draft,
  draftItem,
  lawyers,
  lawyersLoaded,
  activity,
  onContinueDraft,
  onOpenCase,
  onNavigate,
  onExploreDirectory,
}: {
  greeting?: React.ReactNode;
  draft: any;
  draftItem?: Row;
  lawyers: RealLawyer[];
  lawyersLoaded: boolean;
  activity: Array<{ id: string; title: string; detail: string; time: string; caseId?: string }>;
  onContinueDraft: () => void;
  onOpenCase: (id: string) => void;
  onNavigate: (view: NavTarget) => void;
  onExploreDirectory?: (opts?: { search?: string; category?: string; lawyerId?: string }) => void;
}) {
  const hasSummary = Boolean(draft?.summary && draft.summary.trim().length >= 30);
  const hasDocs = Boolean(draftItem?.documents_count && draftItem.documents_count > 0);
  const draftTitle = draft?.title || 'Tu borrador de caso';

  return (
    <>
      <section className="client-hero-frame">
        {greeting}
        <div className="landing-status-box status-draft-stepper-box">
        <div className="status-box-main-col">
          <div className="status-badge-inline">
            <span className="status-icon-dot-badge">
              <FileText size={16} />
            </span>
            <span>Tienes un borrador en progreso</span>
          </div>
          <p className="status-box-desc">
            <strong>{draftTitle}</strong> · Retoma tu expediente y confirma la publicación cuando estés listo.
          </p>

          <div className="horizontal-stepper-track">
            <div className="stepper-step completed">
              <div className="stepper-dot">
                <Check size={11} strokeWidth={3} />
              </div>
              <span className="stepper-label">Situación</span>
            </div>
            <div className="stepper-line completed" />
            <div className={`stepper-step ${hasSummary ? 'completed' : 'active'}`}>
              <div className="stepper-dot">
                {hasSummary ? <Check size={11} strokeWidth={3} /> : <span className="inner-dot" />}
              </div>
              <span className="stepper-label">Detalles</span>
            </div>
            <div className={`stepper-line ${hasSummary ? 'completed' : ''}`} />
            <div className={`stepper-step ${hasDocs ? 'completed' : hasSummary ? 'active' : ''}`}>
              <div className="stepper-dot">
                {hasDocs ? <Check size={11} strokeWidth={3} /> : hasSummary ? <span className="inner-dot" /> : null}
              </div>
              <span className="stepper-label">Documentos</span>
            </div>
            <div className={`stepper-line ${hasDocs ? 'completed' : ''}`} />
            <div className={`stepper-step ${hasDocs ? 'active' : ''}`}>
              <div className="stepper-dot">{hasDocs ? <span className="inner-dot" /> : null}</div>
              <span className="stepper-label">Revisión</span>
            </div>
            <div className="stepper-line" />
            <div className="stepper-step">
              <div className="stepper-dot" />
              <span className="stepper-label">Publicación</span>
            </div>
          </div>
        </div>

        <div className="status-action-btns-row">
          <button type="button" className="button button-burgundy" onClick={onContinueDraft}>
            Continuar mi caso →
          </button>
          <button
            type="button"
            className="text-button text-link-quiet icon-only"
            title="Ver borrador"
            onClick={onContinueDraft}
          >
            <MoreVertical size={18} />
          </button>
        </div>
      </div>
      </section>

      <div className="lawyers-assistant-split-row">
        <div className="lawyers-column-content">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Abogados recomendados para tu caso</h3>
              <p className="section-subtitle">
                Profesionales verificados disponibles en la plataforma.
              </p>
            </div>
            <button
              type="button"
              className="section-link-button"
              onClick={() => {
                if (onExploreDirectory) onExploreDirectory();
                else if (typeof window !== 'undefined') window.location.href = '/abogados';
                else onNavigate('cases');
              }}
            >
              Ver todos los abogados →
            </button>
          </div>

          <RealLawyersGrid
            lawyers={lawyers}
            loaded={lawyersLoaded}
            limit={4}
            compact
            onCreateCase={onContinueDraft}
            onExploreDirectory={onExploreDirectory}
          />
        </div>

        <div className="assistant-column-content">
          <div className="client-right-unified-panel">
            <RealActivityBox activity={activity} onOpenCase={onOpenCase} onNavigate={onNavigate} />

            <div className="escrow-security-card unified-rail-sub">
              <div className="escrow-header-row">
                <ShieldCheck size={18} className="shield-icon" />
                <strong>Tu información está protegida</strong>
              </div>
              <p>
                Tus datos personales y documentos privados solo se comparten con los abogados que autorices expresamente.
              </p>
            </div>
          </div>
        </div>
      </div>

      <ResourcesSection count={4} />
    </>
  );
}

/* =========================================================================================
 * OPTION 3: Caso en revisión o publicado (datos reales)
 * ========================================================================================= */
function PublishedStateArea({
  greeting,
  publishedCase,
  lawyers,
  lawyersLoaded,
  activity,
  onOpenCase,
  onNavigate,
  onOpenChat,
  onExploreDirectory,
  onOpenAssistant,
}: {
  greeting?: React.ReactNode;
  publishedCase: Row | null;
  lawyers: RealLawyer[];
  lawyersLoaded: boolean;
  activity: Array<{ id: string; title: string; detail: string; time: string; caseId?: string }>;
  onOpenCase: (caseId: string) => void;
  onNavigate: (view: NavTarget) => void;
  onOpenChat?: (caseId: string, lawyerId: string) => void;
  onExploreDirectory?: (opts?: { search?: string; category?: string; lawyerId?: string }) => void;
  onOpenAssistant?: () => void;
}) {
  const caseTitle = publishedCase?.title || 'Tu caso activo';
  const caseId = publishedCase?.id || '';
  const isInReview = publishedCase?.status === 'review';
  const requestsCount = Number(publishedCase?.requests_count || 0);
  const proposalsCount = Number(publishedCase?.proposals_count || 0);

  const nextActionText = isInReview
    ? 'Estamos validando el resumen anónimo de tu caso.'
    : proposalsCount > 0
    ? `Tienes ${proposalsCount} ${proposalsCount === 1 ? 'propuesta lista' : 'propuestas listas'} para comparar.`
    : requestsCount > 0
    ? `${requestsCount} ${requestsCount === 1 ? 'abogado mostró' : 'abogados mostraron'} interés. Revisa su perfil o conversa primero.`
    : 'Invita especialistas verificados del directorio para acelerar propuestas.';

  return (
    <>
      <section className="client-hero-frame">
        {greeting}
        <div className="landing-status-box status-published-stepper-box">
          <div className="status-box-main-col">
            <span className="status-eyebrow-text">Tu caso más reciente</span>
            <div className="status-title-badge-row">
              <h2 className="status-case-name">{caseTitle}</h2>
              <span className={isInReview ? 'mj-revision' : 'status-pill-green'}>
                {isInReview ? '● En revisión' : '● Publicado'}
              </span>
              <span className="status-pill-muted">
                {isInReview
                  ? 'Validando resumen anónimo'
                  : requestsCount === 0
                  ? 'Esperando interés de abogados'
                  : `${requestsCount} ${requestsCount === 1 ? 'abogado interesado' : 'abogados interesados'}`}
              </span>
            </div>

            <div className="horizontal-stepper-track published-track">
              <div className="stepper-step completed">
                <div className="stepper-dot">
                  <Check size={11} strokeWidth={3} />
                </div>
                <span className="stepper-label">Preparado</span>
              </div>
              <div className="stepper-line completed" />
              <div className={`stepper-step ${isInReview ? 'active' : 'completed'}`}>
                <div className="stepper-dot">
                  {isInReview ? <span className="inner-dot" /> : <Check size={11} strokeWidth={3} />}
                </div>
                <span className="stepper-label">{isInReview ? 'En revisión' : 'Publicado'}</span>
              </div>
              <div className={`stepper-line ${!isInReview ? 'completed' : ''}`} />
              <div className={`stepper-step ${!isInReview ? 'active' : ''}`}>
                {isInReview ? <div className="stepper-dot" /> : <div className="stepper-dot-badge">{proposalsCount}</div>}
                <span className="stepper-label">Propuestas</span>
              </div>
              <div className="stepper-line" />
              <div className="stepper-step">
                <div className="stepper-dot" />
                <span className="stepper-label">Abogado elegido</span>
              </div>
              <div className="stepper-line" />
              <div className="stepper-step">
                <div className="stepper-dot" />
                <span className="stepper-label">En curso</span>
              </div>
            </div>
          </div>

          <div className="status-action-btns-row">
            <button
              type="button"
              className="button button-burgundy"
              onClick={() => (caseId ? onOpenCase(caseId) : onNavigate('cases'))}
            >
              Ver mi caso →
            </button>
          </div>
        </div>
      </section>

      <section className="client-lawyers-strip" aria-label="Abogados verificados disponibles">
        <RealLawyersGrid
          lawyers={lawyers}
          loaded={lawyersLoaded}
          limit={10}
          carousel
          carouselTitle="Abogados verificados disponibles"
          carouselSubtitle={
            isInReview
              ? 'Explora perfiles mientras revisamos tu caso.'
              : 'Invita a un abogado a revisar el resumen de tu caso.'
          }
          withActions={!isInReview}
          caseId={caseId}
          onOpenChat={onOpenChat}
          onNavigate={onNavigate}
          onExploreDirectory={onExploreDirectory}
          onCreateCase={() => (caseId ? onOpenCase(caseId) : onNavigate('cases'))}
        />
      </section>

      <div className="client-blog-activity-split">
        <div className="client-blog-col">
          <ResourcesSection count={4} columns={2} />
        </div>

        <aside className="client-activity-rail" aria-label="Próxima acción, actividad y preguntas frecuentes">
          <div className="client-activity-cardless">
            {!isInReview && (
              <div className="cardless-next-action">
                <div className="cardless-next-head">
                  <Zap size={14} />
                  <strong>Tu próxima acción</strong>
                </div>
                <p>{nextActionText}</p>
              </div>
            )}

            <RealActivityBox
              activity={activity}
              onOpenCase={onOpenCase}
              onNavigate={onNavigate}
              cardless
            />
          </div>

          <section className="client-faq-rail" aria-label="Preguntas clave del proceso">
            <div className="client-faq-head">
              <HelpCircle size={15} />
              <span>Preguntas clave del proceso</span>
            </div>
            <div className="client-faq-list">
              <details className="client-faq-item">
                <summary>
                  <span>¿Cuándo ven los abogados mis datos personales?</span>
                  <ChevronDown size={15} />
                </summary>
                <p>
                  Tu caso se publica de forma anónima. Solo compartimos tu nombre, contacto y documentos privados con el abogado al que tú autorices acceso.
                </p>
              </details>
              <details className="client-faq-item">
                <summary>
                  <span>¿Tiene algún costo conversar o recibir propuestas?</span>
                  <ChevronDown size={15} />
                </summary>
                <p>
                  No. Puedes invitar especialistas, chatear y comparar propuestas por escrito sin costo antes de decidir con quién trabajar.
                </p>
              </details>
              <details className="client-faq-item">
                <summary>
                  <span>¿Qué pasa cuando acepto una propuesta?</span>
                  <ChevronDown size={15} />
                </summary>
                <p>
                  Tu caso pasa a estado en curso y tendrás seguimiento de hitos, documentos y comunicación directa con tu abogado desde este espacio.
                </p>
              </details>
            </div>
            <div className="client-faq-privacy-note">
              <ShieldCheck size={15} />
              <span>Tu identidad y documentos permanecen ocultos hasta que tú autorices el acceso.</span>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

/* =========================================================================================
 * OPTION 4: Caso en curso (100% datos reales del abogado elegido, hitos y documentos)
 * ========================================================================================= */
function InProgressStateArea({
  greeting,
  inProgressCase,
  activity,
  onOpenCase,
  onNavigate,
  onOpenChat,
  onExploreDirectory,
  onOpenAssistant,
}: {
  greeting?: React.ReactNode;
  inProgressCase: Row | null;
  activity: Array<{ id: string; title: string; detail: string; time: string; caseId?: string }>;
  onOpenCase: (caseId: string) => void;
  onNavigate: (view: NavTarget) => void;
  onOpenChat?: (caseId: string, lawyerId: string) => void;
  onExploreDirectory?: (opts?: { search?: string; category?: string; lawyerId?: string }) => void;
  onOpenAssistant?: () => void;
}) {
  const caseTitle = inProgressCase?.title || 'Tu caso en acompañamiento';
  const caseId = inProgressCase?.id || '';
  const lawyerProf = inProgressCase?.selected_lawyer_profile;
  const lawyerId = inProgressCase?.selected_lawyer || lawyerProf?.id || '';
  const lawyerName = lawyerProf?.name || 'Abogado asignado';
  const lawyerSpecialties =
    Array.isArray(lawyerProf?.specialties) && lawyerProf.specialties.length > 0
      ? lawyerProf.specialties.slice(0, 3).join(' · ')
      : inProgressCase?.category || 'Asesoría jurídica';
  const acceptedProposal = inProgressCase?.accepted_proposal;
  const realEvents: Row[] = Array.isArray(inProgressCase?.recent_events) ? inProgressCase.recent_events : [];
  const realDocs: Row[] = Array.isArray(inProgressCase?.documents) ? inProgressCase.documents : [];

  const isUuid = (str?: string) =>
    Boolean(str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str));

  return (
    <>
      <section className="client-hero-frame">
        {greeting}
        <div className="landing-status-box in-progress-full-card">
        <div className="in-progress-header-row">
          <div>
            <span className="status-eyebrow-text">Tu caso en curso</span>
            <h2 className="status-case-name">{caseTitle}</h2>
            <p className="status-assigned-sub">
              Abogado asignado: {lawyerName}
              {acceptedProposal?.amount ? ` · Honorarios acordados: ${formatMoney(acceptedProposal.amount)} COP` : ''}
            </p>
          </div>
          <button
            type="button"
            className="button button-burgundy"
            onClick={() => (caseId ? onOpenCase(caseId) : onNavigate('cases'))}
          >
            Ver avance del caso →
          </button>
        </div>

        <div className="horizontal-stepper-track in-progress-track">
          <div className="stepper-step completed">
            <div className="stepper-dot">
              <Check size={11} strokeWidth={3} />
            </div>
            <span className="stepper-label">Preparado</span>
          </div>
          <div className="stepper-line completed" />
          <div className="stepper-step completed">
            <div className="stepper-dot">
              <Check size={11} strokeWidth={3} />
            </div>
            <span className="stepper-label">Publicado</span>
          </div>
          <div className="stepper-line completed" />
          <div className="stepper-step completed">
            <div className="stepper-dot">
              <Check size={11} strokeWidth={3} />
            </div>
            <span className="stepper-label">Propuestas</span>
          </div>
          <div className="stepper-line completed" />
          <div className="stepper-step completed">
            <div className="stepper-dot">
              <Check size={11} strokeWidth={3} />
            </div>
            <span className="stepper-label">Abogado elegido</span>
          </div>
          <div className="stepper-line completed" />
          <div className="stepper-step active in-progress-node">
            <div className="stepper-dot">
              <span className="inner-dot" />
            </div>
            <span className="stepper-label">En curso</span>
          </div>
        </div>
      </div>
      </section>

      <div className="in-progress-details-grid">
        <div className="details-col left-details-col">
          <div className="dashboard-panel-card lawyer-assigned-panel">
            <h3 className="panel-title">Tu abogado asignado</h3>
            <div className="assigned-lawyer-card-box">
              <Avatar name={lawyerName} url={lawyerProf?.avatar_url} large />
              <div className="assigned-lawyer-text">
                <div className="lawyer-name-row">
                  <h4>{lawyerName}</h4>
                  <span className="pill-en-curso">✓ En curso</span>
                </div>
                {lawyerProf?.city && (
                  <div className="lawyer-rating-row">
                    <span>{lawyerProf.city} · Abogado verificado</span>
                  </div>
                )}
                <p className="lawyer-specialties-txt">{lawyerSpecialties}</p>
              </div>
            </div>

            <div className="assigned-actions-row">
              <button
                type="button"
                className="button outline small"
                onClick={() => {
                  if (onOpenChat && isUuid(caseId) && isUuid(lawyerId)) {
                    onOpenChat(caseId, lawyerId);
                  } else {
                    onNavigate('messages');
                  }
                }}
              >
                Enviar mensaje / Llamar
              </button>
              <button
                type="button"
                className="button outline small"
                onClick={() => {
                  if (onExploreDirectory) {
                    onExploreDirectory(isUuid(lawyerId) ? { lawyerId } : undefined);
                  } else if (typeof window !== 'undefined') {
                    window.location.href = isUuid(lawyerId) ? `/abogados/${lawyerId}` : '/abogados';
                  }
                }}
              >
                Ver perfil
              </button>
              <button
                type="button"
                className="button outline small"
                onClick={() => (caseId ? onOpenCase(caseId) : onNavigate('cases'))}
              >
                Abrir expediente
              </button>
            </div>
          </div>

          <div className="in-progress-sub-columns">
            <div className="dashboard-panel-card next-steps-panel">
              <h3 className="panel-title">Avance del expediente</h3>
              {realEvents.length > 0 ? (
                <div className="checklist-stack">
                  {realEvents.slice(0, 4).map((ev) => (
                    <div key={ev.id} className="checklist-row">
                      <div className="check-bullet blue-bullet" />
                      <span className="checklist-item-title">{ev.title}</span>
                      <span className="checklist-date">{formatRelativeTime(ev.created_at)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '13px', color: '#796c6e', margin: 0, lineHeight: 1.5 }}>
                  Los hitos y actualizaciones que publique tu abogado aparecerán aquí en tiempo real.
                </p>
              )}
            </div>

            <div className="dashboard-panel-card case-documents-panel">
              <div className="panel-header-with-link">
                <h3 className="panel-title">Documentos del caso</h3>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => (caseId ? onOpenCase(caseId) : onNavigate('cases'))}
                >
                  Ver todos →
                </button>
              </div>

              {realDocs.length > 0 ? (
                <div className="documents-list-stack">
                  {realDocs.slice(0, 4).map((doc) => (
                    <div key={doc.id} className="document-entry-row">
                      <FileText size={16} className="doc-icon" />
                      <span className="doc-filename">{doc.name}</span>
                      <span
                        className={
                          doc.state === 'clean' ? 'badge-status-green' : 'badge-status-orange'
                        }
                      >
                        {doc.state === 'clean' ? 'Disponible' : 'Preparando'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '13px', color: '#796c6e', margin: 0, lineHeight: 1.5 }}>
                  Aún no hay documentos adjuntos en este expediente. Puedes subir PDFs o DOCX desde tu caso.
                </p>
              )}
            </div>
          </div>

          <ResourcesSection count={3} />
        </div>

        <div className="details-col right-details-col">
          <RealActivityBox activity={activity} onOpenCase={onOpenCase} onNavigate={onNavigate} />

          <AssistantQuickCard
            title="¿Dudas durante el proceso?"
            subtitle="Orientación rápida sobre tu caso en acompañamiento"
            prompts={[
              '¿Qué debe incluir un poder especial?',
              '¿Cómo seguir las etapas de mi proceso?',
              '¿Qué preguntar en nuestra próxima llamada?',
            ]}
            onOpenAssistant={onOpenAssistant}
          />
        </div>
      </div>
    </>
  );
}

/* =========================================================================================
 * SUB-COMPONENTS (REAL DATA)
 * ========================================================================================= */
function AssistantQuickCard({
  title,
  subtitle,
  prompts,
  onOpenAssistant,
}: {
  title: string;
  subtitle: string;
  prompts: string[];
  onOpenAssistant?: () => void;
}) {
  return (
    <div className="assistant-quick-trigger-card match-assistant-card" aria-label="Orientación rápida con MatchAsistente">
      <div className="assistant-quick-trigger-head">
        <div className="assistant-quick-trigger-icon">
          <Sparkles size={18} />
        </div>
        <div>
          <h4>{title}</h4>
          <span>{subtitle}</span>
        </div>
      </div>

      <div className="assistant-quick-prompts-list">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="assistant-quick-prompt-pill"
            onClick={() => onOpenAssistant?.()}
          >
            <span>{prompt}</span>
            <ArrowRight size={14} />
          </button>
        ))}
      </div>

      <button
        type="button"
        className="button outline small"
        style={{ width: '100%' }}
        onClick={() => onOpenAssistant?.()}
      >
        Abrir MatchAsistente IA →
      </button>
    </div>
  );
}

function RealActivityBox({
  activity,
  onOpenCase,
  onNavigate,
  emptyMode = false,
  cardless = false,
}: {
  activity: Array<{ id: string; title: string; detail: string; time: string; caseId?: string; kind?: string }>;
  onOpenCase: (id: string) => void;
  onNavigate: (view: NavTarget) => void;
  emptyMode?: boolean;
  cardless?: boolean;
}) {
  if (activity.length === 0) {
    return (
      <div className={`${cardless ? 'cardless-activity-section' : `landing-activity-box ${emptyMode ? 'empty-activity-box' : ''}`}`}>
        <div className="activity-box-header">
          <h3>Actividad reciente</h3>
        </div>
        <div className="empty-activity-content">
          {!cardless && <img src="/despacho/carta.svg" width="86" height="67" alt="" />}
          <h4>Sin novedades por ahora</h4>
          <p>Aquí llegarán las solicitudes de acceso, los mensajes y las propuestas.</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cardless ? 'cardless-activity-section' : 'ed-card landing-activity-box'}
      style={cardless ? undefined : { padding: '20px 22px' }}
    >
      <div className="ed-card-head" style={{ marginBottom: '14px' }}>
        <h3 className="ed-card-title" style={{ fontSize: '15px' }}>
          <Clock size={15} /> Actividad reciente
        </h3>
        <button type="button" className="ed-card-link" onClick={() => onNavigate('cases')}>
          Ver casos
        </button>
      </div>
      <ul className="ed-timeline-list">
        {activity.map((ev) => (
          <li
            key={ev.id}
            className="ed-timeline-item"
            style={{ cursor: ev.caseId ? 'pointer' : 'default' }}
            onClick={() => {
              if (ev.caseId) onOpenCase(ev.caseId);
            }}
          >
            <span className="ed-timeline-dot" />
            <strong>{ev.title}</strong>
            <small>
              {ev.detail ? `${ev.detail} · ` : ''}
              {ev.time}
            </small>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RealLawyersGrid({
  lawyers,
  loaded,
  limit = 3,
  compact = false,
  carousel = false,
  carouselTitle,
  carouselSubtitle,
  withActions = false,
  caseId,
  onOpenChat,
  onNavigate,
  onExploreDirectory,
  onCreateCase,
}: {
  lawyers: RealLawyer[];
  loaded: boolean;
  limit?: number;
  compact?: boolean;
  carousel?: boolean;
  carouselTitle?: string;
  carouselSubtitle?: string;
  withActions?: boolean;
  caseId?: string;
  onOpenChat?: (caseId: string, lawyerId: string) => void;
  onNavigate?: (view: NavTarget) => void;
  onExploreDirectory?: (opts?: { search?: string; category?: string; lawyerId?: string }) => void;
  onCreateCase: () => void;
}) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const syncCarouselArrows = React.useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    if (!carousel) return;
    syncCarouselArrows();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener('scroll', syncCarouselArrows, { passive: true });
    window.addEventListener('resize', syncCarouselArrows);
    return () => {
      el.removeEventListener('scroll', syncCarouselArrows);
      window.removeEventListener('resize', syncCarouselArrows);
    };
  }, [carousel, lawyers.length, loaded, syncCarouselArrows]);

  const scrollByStep = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('.lawyer-light-card');
    const step = firstCard ? (firstCard.offsetWidth + 14) * 2 : Math.max(560, el.clientWidth * 0.85);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const goAllLawyers = () => {
    if (onExploreDirectory) onExploreDirectory();
    else if (typeof window !== 'undefined') window.location.href = '/abogados';
    else onNavigate?.('cases');
  };

  const carouselHeader = carousel && carouselTitle ? (
    <div className="section-header-row lawyers-carousel-header">
      <div>
        <h3 className="section-title">{carouselTitle}</h3>
        {carouselSubtitle && <p className="section-subtitle">{carouselSubtitle}</p>}
      </div>
      <div className="lawyers-carousel-controls">
        <button
          type="button"
          className="lawyers-carousel-arrow"
          aria-label="Abogados anteriores"
          disabled={!canScrollLeft}
          onClick={() => scrollByStep(-1)}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          className="lawyers-carousel-arrow"
          aria-label="Siguientes abogados"
          disabled={!canScrollRight}
          onClick={() => scrollByStep(1)}
        >
          <ChevronRight size={16} />
        </button>
        <button type="button" className="section-link-button" onClick={goAllLawyers}>
          Ver todos →
        </button>
      </div>
    </div>
  ) : null;

  if (!loaded) {
    return (
      <>
        {carouselHeader}
        <div className="lawyer-cards-grid count-2" aria-busy="true" aria-label="Cargando abogados verificados">
          {[0, 1].map((i) => (
            <div key={i} className="lawyer-light-card lawyer-card-skeleton" aria-hidden="true">
              <div className="lawyer-skel-row">
                <span className="lawyer-skel-avatar" />
                <div className="lawyer-skel-lines">
                  <span className="lawyer-skel-line w-60" />
                  <span className="lawyer-skel-line w-40" />
                </div>
              </div>
              <span className="lawyer-skel-line w-50" />
              <div className="lawyer-skel-foot">
                <span className="lawyer-skel-line w-45" />
                <span className="lawyer-skel-btn" />
              </div>
            </div>
          ))}
        </div>
      </>
    );
  }

  if (lawyers.length === 0) {
    return (
      <div
        className="dashboard-panel-card"
        style={{
          padding: '24px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <ShieldCheck size={28} style={{ color: '#6b2d3e' }} />
        <h4 style={{ margin: 0, fontSize: '16px', color: '#1e191a' }}>
          Abogados con tarjeta profesional verificada
        </h4>
        <p style={{ margin: 0, fontSize: '13.5px', color: '#6a5e60', maxWidth: '480px', lineHeight: 1.55 }}>
          Cuando publicas tu caso, queda visible de forma anónima para abogados con tarjeta profesional validada, quienes pueden solicitarte acceso y enviarte propuestas claras por escrito.
        </p>
        <div style={{ display: 'flex', gap: '10px', marginTop: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="button button-burgundy small" onClick={onCreateCase}>
            {caseId ? 'Ver mi caso →' : 'Empezar mi caso →'}
          </button>
          <button
            type="button"
            className="button outline small"
            onClick={() => {
              if (onExploreDirectory) onExploreDirectory();
              else if (typeof window !== 'undefined') window.location.href = '/abogados';
            }}
          >
            Explorar directorio
          </button>
        </div>
      </div>
    );
  }

  const visible = lawyers.slice(0, limit);

  // Adaptive horizontal featured layout when only 1 verified lawyer exists (eliminates 66% empty void)
  if (visible.length === 1 && !compact) {
    const l = visible[0];
    const goProfile = () => {
      if (onExploreDirectory) onExploreDirectory({ lawyerId: l.id });
      else if (typeof window !== 'undefined') window.location.href = `/abogados/${l.id}`;
    };
    const specs = Array.isArray(l.specialties) && l.specialties.length > 0 ? l.specialties.slice(0, 4) : ['Derecho General'];
    const hasRating = typeof l.rating === 'number' && (l.review_count || 0) > 0;
    const secondaryMeta = hasRating
      ? `${l.rating!.toFixed(1)} (${l.review_count} ${l.review_count === 1 ? 'reseña' : 'reseñas'})`
      : l.years_of_experience
      ? `${l.years_of_experience} años de experiencia`
      : 'Atención virtual y presencial';

    return (
      <article className="lawyer-featured-row-card" onClick={!withActions ? goProfile : undefined} style={!withActions ? { cursor: 'pointer' } : undefined}>
        <div className="lawyer-featured-row-main">
          <div className="lawyer-card-top">
            <Avatar name={l.name} url={l.avatar_url} large />
            <div className="lawyer-title-info">
              <div className="lawyer-name-verified">
                <h4>{l.name}</h4>
                <span
                  className="candidate-verified-pill"
                  title="Tarjeta profesional validada ante el Consejo Superior de la Judicatura"
                >
                  <ShieldCheck size={12} /> Abogado verificado
                </span>
              </div>
              <div className="rating-row" style={{ marginTop: '3px' }}>
                {hasRating && <Star size={13} className="star-gold" />}
                <span>{secondaryMeta} · {l.city || 'Colombia'}</span>
              </div>
            </div>
          </div>

          <p className="lawyer-featured-bio">
            {l.bio?.trim() || 'Profesional del derecho con tarjeta profesional validada ante el Consejo Superior de la Judicatura, disponible para asesoría y representación jurídica.'}
          </p>

          <div className="lawyer-tags-row" style={{ marginTop: 0 }}>
            {specs.map((t) => (
              <span key={t} className="lawyer-spec-tag">
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="lawyer-featured-row-actions">
          <button
            type="button"
            className="button button-burgundy small"
            style={{ width: '100%' }}
            onClick={(e) => {
              e.stopPropagation();
              goProfile();
            }}
          >
            Ver perfil completo
          </button>
          {withActions && (
            <button
              type="button"
              className="button outline small"
              style={{ width: '100%' }}
              onClick={(e) => {
                e.stopPropagation();
                if (onExploreDirectory) onExploreDirectory({ lawyerId: l.id });
                else if (typeof window !== 'undefined') window.location.href = `/abogados/${l.id}`;
                else if (onOpenChat && caseId) onOpenChat(caseId, l.id);
                else onNavigate?.('messages');
              }}
            >
              Invitar al caso
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <>
      {carouselHeader}
      <div
        ref={carousel ? trackRef : undefined}
        className={
          carousel
            ? 'lawyers-carousel-track'
            : `lawyer-cards-grid ${compact ? 'four-columns' : ''} ${visible.length === 2 ? 'count-2' : visible.length === 1 ? 'count-1' : ''}`
        }
      >
        {visible.map((l) => {
          const goProfile = () => {
            if (onExploreDirectory) onExploreDirectory({ lawyerId: l.id });
            else if (typeof window !== 'undefined') window.location.href = `/abogados/${l.id}`;
          };
          const specs = Array.isArray(l.specialties) && l.specialties.length > 0 ? l.specialties.slice(0, 3) : ['Derecho General'];
          const hasRating = typeof l.rating === 'number' && (l.review_count || 0) > 0;
          const ratingText = hasRating
            ? `${l.rating!.toFixed(1)} (${l.review_count} ${l.review_count === 1 ? 'reseña' : 'reseñas'})`
            : l.years_of_experience
            ? `${l.years_of_experience} años de experiencia`
            : 'Disponible para consultas';

          if (compact) {
            return (
              <div key={l.id} className="lawyer-profile-card compact" onClick={goProfile} style={{ cursor: 'pointer' }}>
                <div className="lawyer-card-top">
                  <Avatar name={l.name} url={l.avatar_url} />
                  <div className="lawyer-title-info">
                    <h4>{l.name}</h4>
                    <div className="rating-row">
                      {hasRating && <Star size={12} className="star-gold" />}
                      <span>{ratingText}</span>
                    </div>
                    <p className="compact-tags">{specs.slice(0, 2).join(' · ')}</p>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div
              key={l.id}
              className={`lawyer-profile-card lawyer-light-card ${withActions ? 'has-actions' : ''}`}
              onClick={!withActions ? goProfile : undefined}
              style={!withActions ? { cursor: 'pointer' } : undefined}
            >
              <div className="lawyer-card-top">
                <Avatar name={l.name} url={l.avatar_url} />
                <div className="lawyer-title-info">
                  <div className="lawyer-name-verified">
                    <button type="button" className="lawyer-name-link" onClick={goProfile}>
                      {l.name}
                    </button>
                    <span
                      className="candidate-verified-pill"
                      title="Tarjeta profesional validada ante el Consejo Superior de la Judicatura"
                    >
                      <ShieldCheck size={11} /> Verificado
                    </span>
                  </div>
                  <div className="rating-row">
                    {hasRating && <Star size={12} className="star-gold" />}
                    <span>{ratingText}</span>
                  </div>
                </div>
              </div>

              <div className="lawyer-tags-row">
                {specs.map((t) => (
                  <span key={t} className="lawyer-spec-tag">
                    {t}
                  </span>
                ))}
              </div>

              <div className="lawyer-light-card-footer">
                <span className="lawyer-light-meta">
                  {l.city || 'Colombia'} · Virtual / Presencial
                </span>
                {withActions && (
                  <button
                    type="button"
                    className="button button-burgundy small lawyer-light-invite-btn"
                    onClick={() => {
                      if (onExploreDirectory) onExploreDirectory({ lawyerId: l.id });
                      else if (typeof window !== 'undefined') window.location.href = `/abogados/${l.id}`;
                      else if (onOpenChat && caseId) onOpenChat(caseId, l.id);
                      else onNavigate?.('messages');
                    }}
                  >
                    Invitar
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {carousel && (
          <button type="button" className="lawyers-carousel-see-all" onClick={goAllLawyers}>
            <span className="see-all-icon">
              <ArrowRight size={20} />
            </span>
            <strong>Ver todos los abogados</strong>
            <span>Explora el directorio completo por especialidad y ciudad</span>
          </button>
        )}
      </div>
    </>
  );
}

function ResourcesSection({
  count = 4,
  columns,
}: {
  count?: number;
  columns?: number;
}) {
  return (
    <section className="legal-resources-section" id="recursos" aria-labelledby="resources-heading">
      <div className="section-header-row">
        <div>
          <h3 id="resources-heading" className="section-title">
            Blog jurídico
          </h3>
          <p className="section-subtitle">
            Artículos y análisis prácticos escritos por especialistas para resolver dudas legales en Colombia.
          </p>
        </div>
        <Link href="/blog" className="section-link-button">
          Ver todo el blog →
        </Link>
      </div>

      <div className={`resources-cards-grid count-${count}${columns === 2 ? ' blog-cols-2' : ''}`}>
        {BLOG_ARTICLES.slice(0, count).map((art) => (
          <Link
            key={art.slug}
            href={`/blog/${art.slug}`}
            className="resource-card blog-article-card"
          >
            <div
              className={`resource-thumb-box ${art.bgClass}`}
              style={{ backgroundImage: `url(${art.img})` }}
            >
              <span className="resource-tag">{art.tag}</span>
            </div>
            <div className="resource-info">
              <h4>{art.title}</h4>
              <p className="blog-card-excerpt">{art.summary}</p>
              <span className="resource-reading-time">
                {art.author} · {art.readingTime}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* =========================================================================================
 * SKELETON
 * ========================================================================================= */
export function DashboardSkeleton() {
  return (
    <div className="client-landing-root dashboard-skeleton-root" aria-busy="true" aria-label="Cargando espacio">
      <div className="skeleton-hero-banner" />
      <div className="landing-status-split-row">
        <div className="skeleton-status-box" />
        <div className="skeleton-activity-box" />
      </div>
      <div className="lawyers-assistant-split-row">
        <div className="skeleton-lawyers-col" />
        <div className="skeleton-assistant-box" />
      </div>
    </div>
  );
}
