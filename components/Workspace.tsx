'use client';
import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  FolderOpen,
  Lock,
  LogOut,
  MapPin,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Users,
  FileText,
  MessageCircle,
  Home,
  Sparkles,
  Zap,
} from 'lucide-react';
import { api } from '@/lib/browser';
import { categories, statusLabels } from '@/lib/shared';
import { Brand } from './Landing';
import { CaseForm, Field, Modal, ProfileForm, type Row } from './Forms';
import CaseIntake from './CaseIntake';
import { importIntake } from '@/lib/import-intake';
import CaseView from './CaseView';
import Avatar from './Avatar';
import { safeAvatar } from '@/lib/avatar';
import AdminPanel from './AdminPanel';
import Notifications from './Notifications';
import Messenger, { type ChatTarget } from './Messenger';
import LawyerSidebar from './LawyerSidebar';
import LawyerOnboardingDashboard from './LawyerOnboardingDashboard';
import LawyerHomeDashboard from './LawyerHomeDashboard';
import ClientAdaptiveDashboard from './ClientAdaptiveDashboard';
import MatchAssistantChat from './MatchAssistantChat';
import LawyerDirectory from './LawyerDirectory';
import LawyerProfileView from './LawyerProfileView';
import InviteModal from './InviteModal';
import type { LawyerData } from './LawyerCard';
import { calculateProfileProgress, getFirstIncompleteStep } from '@/lib/lawyer-profile';
import { draftStore } from '@/lib/intake';
import ErrorBoundary from './ErrorBoundary';

export type Run = (fn: () => Promise<void>) => Promise<void>;
export type WorkProps = {
  me: Row;
  session: Session;
  run: Run;
  busy: boolean;
  onNotice: (s: string) => void;
  onInfo: (s: string) => void;
  onRefreshMe: () => Promise<void>;
  onLogout: () => void;
  onChat?: (caseId: string, lawyerId: string) => void;
  onGoToProfile?: (step?: number) => void;
  onExploreDirectory?: (opts?: { search?: string; category?: string; lawyerId?: string }) => void;
  initialCaseId?: string;
  initialView?: string;
};

export default function Workspace(props: WorkProps) {
  const { me, run, busy, onNotice } = props,
    p = me.profile,
    isLawyer = p.role === 'lawyer';
  const cacheKey = 'lexmarket.user_cases.' + props.session.user.id;
  const initialCases = (() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return null;
  })();

  const dataCacheRef = useRef<Record<string, Row[]>>(
    initialCases ? { cases: initialCases } : {}
  );
  const [view, setView] = useState(props.initialCaseId ? 'cases' : (props.initialView || 'welcome')),
    [caseId, setCaseId] = useState(props.initialCaseId || ''),
    [items, setItems] = useState<Row[]>(initialCases || []),
    [userCasesCache, setUserCasesCache] = useState<Row[]>(initialCases || []),
    [initialLoaded, setInitialLoaded] = useState(Boolean(initialCases)),
    [draftLoading, setDraftLoading] = useState(true),
    [loading, setLoading] = useState(!initialCases),
    [refreshing, setRefreshing] = useState(false),
    [loadError, setLoadError] = useState(''),
    [create, setCreate] = useState(false),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState(''),
    [revision, setRevision] = useState(0),
    [admin, setAdmin] = useState<Row | null>(null);
  const [chatOpen, setChatOpen] = useState(false),
    [chatTarget, setChatTarget] = useState<ChatTarget | null>(null),
    [assistantOpen, setAssistantOpen] = useState(false),
    [headerScrolled, setHeaderScrolled] = useState(false),
    [switchingRole, setSwitchingRole] = useState(false);

  const handleSwitchRole = async (nextRole: 'client' | 'lawyer') => {
    if (switchingRole) return;
    setSwitchingRole(true);
    setMobileAccountOpen(false);
    try {
      await run(async () => {
        const res = await api('me/switch-role', 'POST', { role: nextRole });
        try {
          sessionStorage.removeItem(cacheKey);
        } catch {}
        dataCacheRef.current = {};
        setCaseId('');
        setView('welcome');
        await props.onRefreshMe();
        if (nextRole === 'lawyer') {
          onNotice(
            res?.needsVerification
              ? 'Perfil de abogado activado. Completa tu verificación profesional.'
              : 'Cambiaste a modo Abogado.'
          );
        } else {
          onNotice('Cambiaste a modo Cliente.');
        }
      });
    } finally {
      setSwitchingRole(false);
    }
  };

  useEffect(() => {
    const onScroll = () => setHeaderScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [draftCase, setDraftCase] = useState<{
    title?: string;
    category?: string;
    city?: string;
    summary?: string;
    stage?: string;
  } | null>(null);
  const googleAvatar = safeAvatar(props.session.user.user_metadata?.avatar_url || props.session.user.user_metadata?.picture);
  const avatar = p.avatar_url !== undefined && p.avatar_url !== null ? (p.avatar_url === '' ? '' : p.avatar_url) : (googleAvatar || '');

  const [profileTargetStep, setProfileTargetStep] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedStep = localStorage.getItem('lexmarket.lawyer_current_step');
        if (savedStep) return parseInt(savedStep, 10) || 1;
      } catch {}
    }
    return 1;
  });
  const [unreadMsgCount, setUnreadMsgCount] = useState<number>(0);
  const [topSearch, setTopSearch] = useState('');
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);
  const mobileAccountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileAccountOpen) return;
    const onDown = (e: MouseEvent) => {
      if (mobileAccountRef.current && !mobileAccountRef.current.contains(e.target as Node)) {
        setMobileAccountOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileAccountOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileAccountOpen]);
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryCategory, setDirectoryCategory] = useState('');
  const [selectedLawyerId, setSelectedLawyerId] = useState('');
  const [inviteLawyer, setInviteLawyer] = useState<LawyerData | null>(null);
  const [pipelineFilter, setPipelineFilter] = useState<'all' | 'engaged' | 'granted' | 'requested'>('all');
  const [clientCaseFilter, setClientCaseFilter] = useState<'all' | 'draft' | 'published' | 'engaged'>('all');
  const [notifPrefs, setNotifPrefs] = useState<{ newCases: boolean; messagesAndProposals: boolean }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`lexmarket.notif_prefs.${props.session.user.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            newCases: parsed.newCases !== false,
            messagesAndProposals: parsed.messagesAndProposals !== false,
          };
        }
      } catch {}
    }
    return { newCases: true, messagesAndProposals: true };
  });

  function updateNotifPref(key: 'newCases' | 'messagesAndProposals', value: boolean) {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem(`lexmarket.notif_prefs.${props.session.user.id}`, JSON.stringify(next));
      } catch {}
      return next;
    });
    onNotice('Preferencias de notificación guardadas.');
  }

  function openChat(cId: string, lawyerId: string) {
    if (!cId || !lawyerId) {
      navigate('messages');
      return;
    }
    setChatTarget({ case_id: cId, lawyer_id: lawyerId });
    setChatOpen(true);
  }

  const handleGoToProfile = (step?: number) => {
    if (typeof step === 'number' && step >= 1 && step <= 6) {
      setProfileTargetStep(step);
    } else {
      setProfileTargetStep(getFirstIncompleteStep(p));
    }
    navigate('profile');
  };

  useEffect(() => {
    api('chats')
      .then((d) => {
        if (d?.items && Array.isArray(d.items)) {
          const unread = d.items.reduce((acc: number, item: any) => acc + (item.unread || 0), 0);
          setUnreadMsgCount(unread);
        }
      })
      .catch(() => {});
  }, [isLawyer, view, revision]);

  useEffect(() => {
    if (!isLawyer && view === 'pagos') {
      setView('cases');
    }
  }, [isLawyer, view]);

  useEffect(() => {
    let active = true;
    setLoadError('');
    if (view === 'profile' || view === 'configuracion' || view === 'messages' || view === 'admin') {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (view === 'directory') {
      setLoading(false);
      setRefreshing(false);
      // Keep client cases warm in the background for InviteModal without flashing loaders
      if (!isLawyer && !dataCacheRef.current.cases) {
        api('cases')
          .then((data) => {
            if (!active) return;
            const list = data?.items || [];
            dataCacheRef.current.cases = list;
            setUserCasesCache(list);
            try {
              sessionStorage.setItem(cacheKey, JSON.stringify(list));
            } catch {}
          })
          .catch(() => {});
      }
      return;
    }

    const endpoint =
      view === 'marketplace'
        ? 'marketplace'
        : view === 'propuestas' || (view === 'pagos' && isLawyer)
        ? 'proposals'
        : 'cases';

    const cached = dataCacheRef.current[endpoint];
    if (cached) {
      // Stale-while-revalidate: show cached data immediately with zero skeleton flicker
      setItems(cached);
      setLoading(false);
      setRefreshing(true);
    } else {
      // Switching to an uncached endpoint: clear previous view's rows so wrong KPIs never flash
      setItems([]);
      setLoading(true);
      setRefreshing(false);
    }

    api(endpoint)
      .then((data) => {
        if (!active) return;
        const nextItems = data?.items || [];
        dataCacheRef.current[endpoint] = nextItems;
        setItems(nextItems);
        if (endpoint === 'cases') {
          setUserCasesCache(nextItems);
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(nextItems));
          } catch {}
        }
        setInitialLoaded(true);
      })
      .catch((e) => {
        if (active) setLoadError(e.message);
        setInitialLoaded(true);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      active = false;
    };
  }, [view, revision, p.verification, isLawyer]);

  useEffect(() => {
    let active = true;
    draftStore('read')
      .then((d) => {
        if (!active) return;
        if (d?.data && (!d.ownerId || d.ownerId === props.session.user.id)) {
          if (!isLawyer && d.data.stage === 'review' && sessionStorage.getItem('lexmarket.resumeReview')) {
            sessionStorage.removeItem('lexmarket.resumeReview');
            setCreate(true);
          }
          setDraftCase({ title: d.data.title, category: d.data.category, city: d.data.city, summary: d.data.public_summary });
        } else {
          setDraftCase(null);
        }
      })
      .catch(() => {
        if (active) setDraftCase(null);
      })
      .finally(() => {
        if (active) setDraftLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision, view, props.session.user.id]);

  function getPathForView(v: string, cid?: string) {
    if (cid) return `/casos/${cid}`;
    if (v === 'cases') return '/mis-casos';
    if (v === 'messages') return '/mensajes';
    if (v === 'directory') return '/explorar';
    if (v === 'propuestas') return '/propuestas';
    if (v === 'marketplace') return '/casos';
    if (v === 'profile') return isLawyer ? '/dashboard/perfil' : '/mi-perfil';
    if (v === 'configuracion') return '/configuracion';
    if (v === 'pagos') return '/pagos';
    if (v === 'admin') return '/admin';
    return isLawyer ? '/dashboard' : '/explorar';
  }

  function navigate(v: string, newCaseId: string = '') {
    if (v === 'messages') setChatOpen(false);
    setView(v);
    setCaseId(newCaseId);
    setQuery('');
    setCategory('');
    if (typeof window !== 'undefined') {
      const targetPath = getPathForView(v, newCaseId);
      if (window.location.pathname !== targetPath || window.location.hash) {
        window.history.pushState(null, '', targetPath);
      }
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentPath = getPathForView(view, caseId);
    if (window.location.pathname !== currentPath || window.location.hash) {
      window.history.replaceState(null, '', currentPath);
    }
    const onPop = () => {
      const path = window.location.pathname;
      if (path.startsWith('/casos/')) {
        const cid = path.replace('/casos/', '');
        setCaseId(cid);
        setView('cases');
      } else if (path === '/mis-casos') {
        setCaseId('');
        setView('cases');
      } else if (path === '/mensajes') {
        setCaseId('');
        setView('messages');
      } else if (path === '/propuestas') {
        setCaseId('');
        setView('propuestas');
      } else if (path === '/mi-perfil' || path === '/perfil' || path === '/dashboard/perfil') {
        setCaseId('');
        setView('profile');
      } else if (path === '/configuracion') {
        setCaseId('');
        setView('configuracion');
      } else if (path === '/pagos') {
        setCaseId('');
        setView('pagos');
      } else if (path === '/casos') {
        setCaseId('');
        setView('marketplace');
      } else if (path === '/admin') {
        setCaseId('');
        setView('admin');
      } else {
        setCaseId('');
        setView('welcome');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const filtered = items.filter((c) => {
    if (isLawyer && view === 'cases' && pipelineFilter !== 'all') {
      if (pipelineFilter === 'engaged' && c.status !== 'engaged') return false;
      if (pipelineFilter === 'granted' && !(c.access_state === 'granted' && c.status !== 'engaged')) return false;
      if (pipelineFilter === 'requested' && c.access_state !== 'requested') return false;
    }
    if (!isLawyer && view === 'cases' && clientCaseFilter !== 'all') {
      if (clientCaseFilter === 'draft' && c.status !== 'draft') return false;
      if (clientCaseFilter === 'published' && !['published', 'review'].includes(c.status)) return false;
      if (clientCaseFilter === 'engaged' && c.status !== 'engaged') return false;
    }
    return (
      (!category || c.category === category) &&
      [c.title, c.city, c.summary].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase())
    );
  });

  const activeCaseForAi = items.find((c) => c.id === caseId) || items[0];

  const floatingDock = (view !== 'messages' || caseId) && (
    <>
      <button
        className="assistant-floating-launcher"
        onClick={() => {
          setAssistantOpen((o) => {
            const next = !o;
            if (next) {
              setChatOpen(false);
              setChatTarget(null);
            }
            return next;
          });
        }}
        aria-label="Abrir MatchAsistente IA"
        title="MatchAsistente: Copiloto Jurídico con IA"
      >
        <Sparkles size={18} className="assistant-launcher-sparkle" />
        <span>MatchAsistente</span>
        <b className="ai-launcher-pill">IA</b>
      </button>
      {assistantOpen && (
        <MatchAssistantChat
          mode="floating"
          onClose={() => setAssistantOpen(false)}
          userRole={isLawyer ? 'lawyer' : 'client'}
          storageKey={`matchjuridico.assistant.v1.${props.session.user.id}.${isLawyer ? 'lawyer' : 'client'}`}
          caseContext={
            activeCaseForAi
              ? {
                  caseTitle: activeCaseForAi.title,
                  caseCategory: activeCaseForAi.category,
                  caseSummary: activeCaseForAi.summary || activeCaseForAi.public_summary,
                }
              : undefined
          }
        />
      )}
      <ErrorBoundary fallbackTitle="No se pudo cargar la ventana de mensajes">
        <Messenger
          onAll={() => navigate('messages')}
          userId={props.session.user.id}
          userName={p.name}
          userAvatar={avatar}
          open={chatOpen}
          target={chatTarget}
          assistantOpen={assistantOpen}
          onOpen={() => {
            setAssistantOpen(false);
            setChatOpen(true);
          }}
          onClose={() => {
            setChatOpen(false);
          }}
          onSelect={(t) => {
            setChatTarget(t);
            if (t) {
              setAssistantOpen(false);
            }
          }}
          onCase={(id) => {
            setChatOpen(false);
            setChatTarget(null);
            navigate('cases', id);
          }}
        />
      </ErrorBoundary>
    </>
  );

  if (isLawyer && view === 'welcome' && !caseId) {
    return (
      <>
        <LawyerHomeDashboard
          userId={props.session.user.id}
          initialLawyerName={p.name}
          initialAvatar={avatar || ''}
          initialProfile={p}
          unreadMessages={unreadMsgCount}
          onNavigate={(route) => {
            if (route === 'inicio') navigate('welcome');
            else if (route === 'casos') navigate('marketplace');
            else if (route === 'propuestas') navigate('propuestas');
            else if (route === 'mis-casos') navigate('cases');
            else if (route === 'mensajes') navigate('messages');
            else if (route === 'pagos') navigate('pagos');
            else if (route === 'perfil') handleGoToProfile(profileTargetStep);
            else if (route === 'configuracion') navigate('configuracion');
            else if (route === 'admin') navigate('admin');
            else if (route === 'help') props.onInfo('help');
            else if (route === 'switch-client') handleSwitchRole('client');
            else navigate('welcome');
          }}
          onOpenCase={(cId) => {
            setCaseId(cId);
            setView('marketplace');
          }}
          onOpenChat={openChat}
          onGoToProfile={(step?: number) => {
            handleGoToProfile(step);
          }}
          onLogout={props.onLogout}
        />
        {floatingDock}
      </>
    );
  }

  if (isLawyer && view === 'profile' && !caseId) {
    return (
      <>
        <LawyerOnboardingDashboard
          initialLawyerName={p.name}
          initialAvatar={avatar || ''}
          initialProfile={p}
          initialLinkedInSynced={Boolean(
            (p.linkedin_url && p.linkedin_url.trim().length > 0) ||
            (typeof window !== 'undefined' &&
              localStorage.getItem('lexmarket.lawyer_onboarding_reset') !== 'true' &&
              (localStorage.getItem('lexmarket.lawyer_linkedin_connected') === 'true' ||
                localStorage.getItem('lexmarket.lawyer_onboarding_state')?.includes('"linkedInSynced":true')))
          )}
          targetStep={profileTargetStep}
          activeMenu="perfil"
          onNavigate={(route) => {
            if (route === 'inicio') navigate('welcome');
            else if (route === 'casos') navigate('marketplace');
            else if (route === 'propuestas') navigate('propuestas');
            else if (route === 'mis-casos') navigate('cases');
            else if (route === 'mensajes') navigate('messages');
            else if (route === 'pagos') navigate('pagos');
            else if (route === 'perfil') navigate('profile');
            else if (route === 'configuracion') navigate('configuracion');
            else if (route === 'admin') navigate('admin');
            else if (route === 'help') props.onInfo('help');
            else if (route === 'switch-client') handleSwitchRole('client');
            else navigate('welcome');
          }}
          onSaveProfile={async (data) => {
            await api('me', 'PUT', data);
            await props.onRefreshMe();
            onNotice('Tu perfil profesional ha sido actualizado.');
          }}
          onLogout={props.onLogout}
        />
        {floatingDock}
      </>
    );
  }

  const lawyerActiveMenu =
    view === 'welcome' && !caseId
      ? 'inicio'
      : view === 'marketplace'
      ? 'casos'
      : view === 'propuestas'
      ? 'propuestas'
      : view === 'messages'
      ? 'mensajes'
      : view === 'cases'
      ? 'mis-casos'
      : view === 'pagos'
      ? 'pagos'
      : view === 'profile'
      ? 'perfil'
      : view === 'configuracion'
      ? 'configuracion'
      : view === 'admin'
      ? 'admin'
      : '';

  return (
    <div className={`app-shell ${isLawyer ? 'lawyer-shell' : ''}`}>
      {isLawyer ? (
        <LawyerSidebar
          activeMenu={lawyerActiveMenu}
          unreadMessages={unreadMsgCount}
          onNavigate={(route) => {
            if (route === 'inicio') navigate('welcome');
            else if (route === 'casos') navigate('marketplace');
            else if (route === 'propuestas') navigate('propuestas');
            else if (route === 'mis-casos') navigate('cases');
            else if (route === 'mensajes') navigate('messages');
            else if (route === 'pagos') navigate('pagos');
            else if (route === 'perfil') handleGoToProfile(profileTargetStep);
            else if (route === 'configuracion') navigate('configuracion');
            else if (route === 'admin') navigate('admin');
            else if (route === 'help') props.onInfo('help');
            else if (route === 'switch-client') handleSwitchRole('client');
          }}
          isAdmin={Boolean(me.admin)}
          onHelp={() => props.onInfo('help')}
        />
      ) : (
        <aside className="sidebar">
          <a href="/" className="sidebar-brand" aria-label="Inicio">
            <Brand />
          </a>
          <div className="workspace-label">TU ESPACIO</div>
          <nav aria-label="Tu espacio">
            {[
              { id: 'welcome', label: 'Inicio', icon: Home, badge: 0, softBadge: false },
              { id: 'cases', label: 'Mis casos', icon: FolderOpen, badge: userCasesCache.length, softBadge: true },
              { id: 'directory', label: 'Abogados', icon: Users, badge: 0, softBadge: false },
              { id: 'messages', label: 'Mensajes', icon: MessageCircle, badge: unreadMsgCount, softBadge: false },
              ...(me.admin ? [{ id: 'admin', label: 'Administración', icon: ShieldCheck, badge: 0, softBadge: false }] : []),
            ].map((n) => (
              <button
                key={n.id}
                className={view === n.id && !caseId ? 'selected' : ''}
                onClick={() => {
                  if (n.id === 'directory') {
                    setSelectedLawyerId('');
                    setDirectorySearch('');
                    setDirectoryCategory('');
                  }
                  navigate(n.id);
                }}
              >
                <n.icon size={19} />
                <span>{n.label}</span>
                {n.id === 'messages' && n.badge > 0 ? (
                  <span className="sidebar-unread-dot" aria-label={`${n.badge} mensajes sin leer`} />
                ) : n.badge > 0 ? (
                  <span className={`sidebar-nav-badge ${n.softBadge ? 'soft' : ''}`}>{n.badge}</span>
                ) : null}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <button type="button" onClick={() => props.onInfo('help')}>
              <CircleHelp size={18} />
              <span>Centro de ayuda</span>
            </button>
            <div className="account">
              <button
                type="button"
                className="sidebar-account-btn"
                onClick={() => navigate('profile')}
                title="Abrir mi cuenta y perfil"
              >
                <Avatar name={p.name} url={avatar} />
                <div>
                  <b>{p.name}</b>
                  <small>Mi cuenta · Perfil</small>
                </div>
              </button>
              <button type="button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={props.onLogout}>
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </aside>
      )}

      <div className={'workspace' + (!isLawyer && view === 'welcome' && !caseId ? ' is-landing' : '')}>
        <header className={'workspace-top' + (headerScrolled ? ' is-scrolled' : '')}>
          <div className="mobile-top-left">
            {caseId ? (
              <button
                type="button"
                className="mobile-top-back"
                onClick={() => {
                  navigate(isLawyer ? 'marketplace' : 'cases', '');
                  setRevision((n) => n + 1);
                }}
              >
                <ArrowLeft size={18} />
                <span>Volver</span>
              </button>
            ) : view === 'directory' && selectedLawyerId ? (
              <button
                type="button"
                className="mobile-top-back"
                onClick={() => setSelectedLawyerId('')}
              >
                <ArrowLeft size={18} />
                <span>Abogados</span>
              </button>
            ) : (
              <button
                type="button"
                className="mobile-top-brand"
                aria-label="Inicio"
                onClick={() => navigate('welcome')}
              >
                <Brand />
              </button>
            )}
          </div>
          {caseId || (view === 'directory' && selectedLawyerId) ? (
            <div className="workspace-breadcrumb" aria-label="Ubicación actual">
              <span className="workspace-breadcrumb-root">
                {caseId
                  ? isLawyer
                    ? 'Casos'
                    : 'Mis casos'
                  : 'Abogados verificados'}
              </span>
              {caseId && (
                <>
                  <ChevronRight size={14} className="workspace-breadcrumb-chev" />
                  <span className="workspace-breadcrumb-code">
                    Caso #MJ-{caseId.replace(/-/g, '').slice(0, 4).toUpperCase()}
                  </span>
                </>
              )}
              {view === 'directory' && selectedLawyerId && (
                <>
                  <ChevronRight size={14} className="workspace-breadcrumb-chev" />
                  <span className="workspace-breadcrumb-code">Perfil profesional</span>
                </>
              )}
            </div>
          ) : !isLawyer ? (
            <form
              className="workspace-top-search"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                setSelectedLawyerId('');
                setDirectoryCategory('');
                setDirectorySearch(topSearch.trim());
                navigate('directory');
              }}
            >
              <input
                type="text"
                value={topSearch}
                onChange={(e) => setTopSearch(e.target.value)}
                placeholder="Buscar abogado, especialidad o ciudad…"
                aria-label="Buscar abogado, especialidad o ciudad"
              />
              <button
                type="submit"
                className="workspace-top-search-go"
                aria-label="Buscar abogados"
                title="Buscar"
              >
                <Search size={15} strokeWidth={2.2} />
              </button>
            </form>
          ) : (
            <div className="workspace-breadcrumb" aria-label="Ubicación actual">
              <span className="workspace-breadcrumb-root">
                {view === 'marketplace'
                  ? 'Casos disponibles'
                  : view === 'propuestas'
                  ? 'Mis propuestas'
                  : view === 'cases'
                  ? 'Mis casos'
                  : view === 'messages'
                  ? 'Mensajes'
                  : view === 'pagos'
                  ? 'Honorarios y acuerdos'
                  : view === 'profile'
                  ? 'Perfil profesional'
                  : view === 'configuracion'
                  ? 'Configuración'
                  : view === 'admin'
                  ? 'Administración'
                  : ''}
              </span>
            </div>
          )}
          <div className="workspace-top-right">
            {!isLawyer ? (
              <button type="button" className="lp-top-cta" onClick={() => setCreate(true)}>
                <Plus size={15} />
                <span className="cta-label-desktop">
                  {userCasesCache.length > 0 ? 'Nuevo caso' : 'Empezar mi caso'}
                </span>
                <span className="cta-label-mobile">Caso</span>
              </button>
            ) : (
              <button
                type="button"
                className="icon-button mobile-only-ai-btn"
                aria-label="Abrir MatchAsistente IA"
                title="MatchAsistente IA"
                onClick={() => {
                  setChatOpen(false);
                  setChatTarget(null);
                  setAssistantOpen((v) => !v);
                }}
              >
                <Sparkles size={19} />
              </button>
            )}
            <Notifications
              userId={props.session.user.id}
              onSelect={(n) => {
                if (n.lawyer_id && n.case_id) openChat(n.case_id, n.lawyer_id);
                else if (n.case_id) navigate('cases', n.case_id);
                else navigate('profile');
              }}
            />
            <div className="header-account-wrap" ref={mobileAccountRef}>
              <button
                type="button"
                className={'header-user-avatar is-dropdown-trigger' + (mobileAccountOpen ? ' is-open' : '')}
                onClick={() => setMobileAccountOpen((v) => !v)}
                aria-expanded={mobileAccountOpen}
                aria-haspopup="menu"
                aria-label="Menú rápido de cuenta"
                title="Acceso rápido de cuenta"
              >
                <Avatar name={p.name} url={avatar} />
                <ChevronDown size={14} className="header-account-chev" />
              </button>
              {mobileAccountOpen && (
                <div className="mobile-account-popover" role="menu">
                  <div className="mobile-account-head">
                    <strong>{p.name}</strong>
                    <small>{props.session.user.email || (isLawyer ? 'Cuenta de abogado' : 'Cuenta de cliente')}</small>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileAccountOpen(false);
                      if (isLawyer) handleGoToProfile(profileTargetStep);
                      else navigate('profile');
                    }}
                  >
                    <Settings size={16} />
                    <span>{isLawyer ? 'Perfil profesional' : 'Mi cuenta y perfil'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileAccountOpen(false);
                      navigate(isLawyer ? 'explore' : 'cases');
                    }}
                  >
                    <FolderOpen size={16} />
                    <span>{isLawyer ? 'Casos disponibles' : 'Mis casos'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileAccountOpen(false);
                      navigate('messages');
                    }}
                  >
                    <MessageCircle size={16} />
                    <span>Mensajes</span>
                  </button>
                  {Boolean(me.admin) && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileAccountOpen(false);
                        navigate('admin');
                      }}
                    >
                      <ShieldCheck size={16} />
                      <span>Administración</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className="account-switch-role-btn"
                    disabled={switchingRole}
                    onClick={() => handleSwitchRole(isLawyer ? 'client' : 'lawyer')}
                  >
                    {isLawyer ? <Home size={16} /> : <BriefcaseBusiness size={16} />}
                    <span>
                      {switchingRole
                        ? 'Cambiando modo…'
                        : isLawyer
                        ? 'Cambiar a modo Cliente'
                        : (p.license || '').trim()
                        ? 'Cambiar a modo Abogado'
                        : 'Activar perfil de abogado'}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileAccountOpen(false);
                      props.onInfo('help');
                    }}
                  >
                    <CircleHelp size={16} />
                    <span>Centro de ayuda</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="is-danger"
                    onClick={() => {
                      setMobileAccountOpen(false);
                      props.onLogout();
                    }}
                  >
                    <LogOut size={16} />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="workspace-main">
          {caseId ? (
            <CaseView
              {...props}
              onChat={openChat}
              id={caseId}
              onGoToProfile={handleGoToProfile}
              onExploreDirectory={(opts) => {
                setDirectorySearch(opts?.search || '');
                setDirectoryCategory(opts?.category || '');
                setSelectedLawyerId(opts?.lawyerId || '');
                navigate('directory');
              }}
              onBack={() => {
                navigate(isLawyer ? 'marketplace' : 'cases', '');
                setRevision((n) => n + 1);
              }}
            />
          ) : (
            <>
              {view === 'propuestas' ? (
                <div className="lawyer-proposals-container" style={{ padding: '12px 16px' }}>
                  <div className="page-heading">
                    <div>
                      <span className="overline">SEGUIMIENTO DE POSTULACIONES</span>
                      <h1>Mis propuestas</h1>
                      <p>
                        Revisa el estado de las propuestas que has enviado a clientes y continúa las conversaciones activas.
                      </p>
                    </div>
                  </div>
                  {items.length === 0 ? (
                    <div className="editorial-empty-state" style={{ background: '#ffffff', border: '1px solid #ebdccc', borderRadius: '18px', padding: '48px 28px', textAlign: 'center', margin: '24px 0' }}>
                      <div className="empty-state-icon" style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#f5eee5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: '#722f37' }}>
                        <FileText size={28} />
                      </div>
                      <h3 style={{ fontSize: '19px', fontWeight: 700, color: '#1e191a', marginBottom: '8px' }}>
                        Todavía no has enviado ninguna propuesta
                      </h3>
                      <p style={{ color: '#6a5e60', fontSize: '14px', maxWidth: '440px', margin: '0 auto 20px', lineHeight: '1.5' }}>
                        Encuentra casos que coincidan con tu experiencia y postúlate para conectar con clientes.
                      </p>
                      <button
                        type="button"
                        className="button button-burgundy"
                        onClick={() => navigate('marketplace')}
                      >
                        Explorar casos disponibles →
                      </button>
                    </div>
                  ) : (
                    <div className="proposals-list-table">
                      {items.map((propItem: any) => (
                        <div key={propItem.id} className="proposal-row-item">
                          <div className="proposal-info">
                            <h4 className="proposal-case-title">{propItem.case?.title || propItem.case_title || 'Asunto legal'}</h4>
                            <span className="proposal-date">
                              Enviada el {propItem.created_at ? new Date(propItem.created_at).toLocaleDateString('es-CO') : 'Reciente'}
                              {propItem.fee ? ` · Honorarios: $${propItem.fee}` : ''}
                            </span>
                          </div>
                          <div className="proposal-status-col">
                            <span className={`proposal-status-pill ${propItem.status || 'sent'}`}>
                              {propItem.status === 'accepted' ? '✓ Aceptada' : propItem.status === 'viewed' ? 'Vista por cliente' : propItem.status === 'replied' ? 'Cliente respondió' : 'Enviada'}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="proposal-action-btn"
                            onClick={() => {
                              if (propItem.case_id) navigate('marketplace', propItem.case_id);
                            }}
                          >
                            Ver caso →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : view === 'messages' ? (
                <ErrorBoundary fallbackTitle="No se pudo cargar el centro de mensajes">
                  <Messenger
                    mode="page"
                    userId={props.session.user.id}
                    userName={p.name}
                    userAvatar={avatar}
                    open
                    target={chatTarget}
                    onOpen={() => {}}
                    onClose={() => {}}
                    onSelect={setChatTarget}
                    onCase={(id) => navigate('cases', id)}
                  />
                </ErrorBoundary>
              ) : view === 'directory' ? (
                selectedLawyerId ? (
                  <LawyerProfileView
                    id={selectedLawyerId}
                    onBack={() => setSelectedLawyerId('')}
                    onInvite={(lawyer) => setInviteLawyer(lawyer)}
                  />
                ) : (
                  <LawyerDirectory
                    embedded
                    initialSearch={directorySearch}
                    initialCategory={directoryCategory}
                    onViewProfile={(lid) => setSelectedLawyerId(lid)}
                    onInvite={(lawyer) => setInviteLawyer(lawyer)}
                  />
                )
              ) : view === 'welcome' ? (
                <ClientAdaptiveDashboard
                  loading={!initialLoaded && items.length === 0 && draftLoading}
                  user={{
                    id: props.session.user.id,
                    name: p.name,
                    email: props.session.user.email,
                    avatar_url: avatar,
                  }}
                  items={items}
                  draftCase={draftCase}
                  onOpenCase={(id) => navigate('cases', id)}
                  onContinueDraft={() => setCreate(true)}
                  onCreateCase={() => setCreate(true)}
                  onNavigate={(dest) => {
                    if (dest === 'documents') navigate('cases');
                    else navigate(dest);
                  }}
                  onOpenChat={openChat}
                  onExploreDirectory={(opts) => {
                    setDirectorySearch(opts?.search || '');
                    setDirectoryCategory(opts?.category || '');
                    setSelectedLawyerId(opts?.lawyerId || '');
                    navigate('directory');
                  }}
                  onOpenAssistant={() => {
                    setChatOpen(false);
                    setChatTarget(null);
                    setAssistantOpen(true);
                  }}
                />
              ) : view === 'profile' ? (
                <>
                  <div className="page-heading">
                    <div>
                      <span className="overline">
                        {isLawyer ? 'HABILITACIÓN Y TRAYECTORIA' : 'MI CUENTA Y PRIVACIDAD'}
                      </span>
                      <h1>{isLawyer ? 'Perfil profesional' : 'Mi cuenta y perfil'}</h1>
                      <p>
                        {isLawyer
                          ? 'Una presentación completa y verificada genera más confianza ante tus clientes.'
                          : 'Administra tus datos básicos y decide cómo te identificas al conversar con abogados.'}
                      </p>
                    </div>
                    {isLawyer && <span className="tag">{statusLabels[p.verification]}</span>}
                  </div>
                  <div className="profile-two-col-grid">
                    <section className="panel" style={{ marginBottom: 0 }}>
                    <div className="profile-photo-manager">
                      <div className="profile-avatar-preview">
                        <Avatar name={p.name} url={avatar} large />
                      </div>
                      <div className="profile-avatar-details">
                        <div className="profile-avatar-title">Foto de perfil</div>
                        <p className="profile-avatar-hint">
                          {avatar
                            ? 'Esta imagen identifica tu cuenta y tus conversaciones.'
                            : isLawyer
                            ? 'Una foto profesional transmite confianza a tus clientes. Te recomendamos subir una fotografía clara y formal.'
                            : 'Tu perfil se muestra anónimo, identificado únicamente con tu inicial.'}
                        </p>
                        <div className="profile-avatar-actions">
                          <label
                            className="button small outline profile-upload-label"
                            style={{ cursor: 'pointer', margin: 0 }}
                          >
                            <span>Subir foto</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif"
                              hidden
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                if (file.size > 2 * 1024 * 1024) {
                                  onNotice('La foto debe pesar menos de 2 MB.');
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onload = () => {
                                  const base64 = reader.result as string;
                                  void run(async () => {
                                    await api('me', 'PUT', { ...p, avatar_url: base64 });
                                    try {
                                      const raw = localStorage.getItem('lexmarket.lawyer_onboarding_state');
                                      if (raw) {
                                        const parsed = JSON.parse(raw);
                                        parsed.avatarUrl = base64;
                                        if (parsed.profileForm) parsed.profileForm.avatar_url = base64;
                                        localStorage.setItem('lexmarket.lawyer_onboarding_state', JSON.stringify(parsed));
                                      }
                                    } catch {}
                                    await props.onRefreshMe();
                                    onNotice('Foto de perfil actualizada.');
                                  });
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                          {avatar ? (
                            isLawyer ? (
                              <button
                                type="button"
                                className="text-button profile-anon-btn"
                                onClick={() =>
                                  void run(async () => {
                                    await api('me', 'PUT', { ...p, avatar_url: '' });
                                    try {
                                      const raw = localStorage.getItem('lexmarket.lawyer_onboarding_state');
                                      if (raw) {
                                        const parsed = JSON.parse(raw);
                                        parsed.avatarUrl = '';
                                        if (parsed.profileForm) parsed.profileForm.avatar_url = '';
                                        localStorage.setItem('lexmarket.lawyer_onboarding_state', JSON.stringify(parsed));
                                      }
                                    } catch {}
                                    await props.onRefreshMe();
                                    onNotice('Foto de perfil eliminada.');
                                  })
                                }
                              >
                                Eliminar foto
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="text-button profile-anon-btn"
                                onClick={() =>
                                  void run(async () => {
                                    await api('me', 'PUT', { ...p, avatar_url: '' });
                                    await props.onRefreshMe();
                                    onNotice('Tu foto ha sido removida. Ahora tu perfil es anónimo.');
                                  })
                                }
                              >
                                Dejar anónimo
                              </button>
                            )
                          ) : googleAvatar ? (
                            <button
                              type="button"
                              className="text-button profile-google-btn"
                              onClick={() =>
                                void run(async () => {
                                  await api('me', 'PUT', { ...p, avatar_url: googleAvatar });
                                  await props.onRefreshMe();
                                  onNotice('Foto de Google restablecida.');
                                })
                              }
                            >
                              Usar foto de Google
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <ProfileForm
                      initial={p}
                      busy={busy}
                      onSave={(data) =>
                        run(async () => {
                          await api('me', 'PUT', data);
                          await props.onRefreshMe();
                          onNotice('Tu perfil está actualizado.');
                        })
                      }
                    />
                    {p.verification_note && (
                      <p className="notice-panel">Nota de verificación: {p.verification_note}</p>
                    )}
                    </section>

                    <aside className="profile-side-stack">
                      <div className="trust-side-card warm">
                        <h3>
                          <Lock size={17} style={{ color: '#6b2d3e' }} /> Tu privacidad bajo control
                        </h3>
                        <p>
                          En MatchJurídico proteges tu identidad mientras evalúas opciones legales.
                        </p>
                        <ul className="privacy-pillars-list">
                          <li>
                            <CheckCircle2 size={15} />
                            <span>Tus casos publicados son anónimos: los abogados solo ven el resumen aprobado y la ciudad.</span>
                          </li>
                          <li>
                            <CheckCircle2 size={15} />
                            <span>Tus documentos y relato completo solo se comparten con quien tú autorices expresamente.</span>
                          </li>
                          <li>
                            <CheckCircle2 size={15} />
                            <span>Puedes retirar el acceso a un abogado en cualquier momento desde tu expediente.</span>
                          </li>
                        </ul>
                      </div>

                      <div className="trust-side-card">
                        <h3>Cuenta y sesión</h3>
                        <div className="account-meta-list">
                          <div className="account-meta-row">
                            <span>Correo</span>
                            <b>{props.session.user.email || 'Cuenta verificada'}</b>
                          </div>
                          <div className="account-meta-row">
                            <span>Tipo de cuenta</span>
                            <b>{isLawyer ? 'Abogado profesional' : 'Cliente personal'}</b>
                          </div>
                          <div className="account-meta-row">
                            <span>Casos registrados</span>
                            <b>{userCasesCache.length}</b>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="button outline small"
                          style={{ width: '100%' }}
                          onClick={props.onLogout}
                        >
                          <LogOut size={15} /> Cerrar sesión
                        </button>
                      </div>
                    </aside>
                  </div>
                </>
              ) : view === 'configuracion' ? (
                <>
                  <div className="page-heading">
                    <div>
                      <span className="overline">AJUSTES DE TU CUENTA</span>
                      <h1>Configuración</h1>
                      <p>Gestiona los accesos de tu cuenta, seguridad y preferencias de notificaciones.</p>
                    </div>
                    {isLawyer && <span className="tag">{statusLabels[p.verification]}</span>}
                  </div>

                  <section className="panel narrow">
                    <h2>Cuenta y seguridad</h2>
                    <p style={{ color: 'var(--muted)', fontSize: '13px', marginBottom: '20px' }}>
                      Información de tu inicio de sesión y estado de verificación.
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '12px 0',
                          borderBottom: '1px solid var(--line)',
                        }}
                      >
                        <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Nombre registrado</span>
                        <b style={{ fontSize: '13px' }}>{p.name}</b>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '12px 0',
                          borderBottom: '1px solid var(--line)',
                        }}
                      >
                        <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Correo electrónico</span>
                        <b style={{ fontSize: '13px' }}>{props.session.user.email}</b>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '12px 0',
                          borderBottom: '1px solid var(--line)',
                        }}
                      >
                        <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Tipo de usuario</span>
                        <b style={{ fontSize: '13px' }}>{isLawyer ? 'Abogado profesional' : 'Cliente'}</b>
                      </div>
                      {isLawyer && (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '12px 0',
                            borderBottom: '1px solid var(--line)',
                          }}
                        >
                          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Estado de habilitación CSJ</span>
                          <b
                            style={{
                              fontSize: '13px',
                              color: p.verification === 'verified' ? '#2e7d32' : '#8c4e00',
                            }}
                          >
                            {statusLabels[p.verification] || 'Pendiente'}
                          </b>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '16px' }}>
                      <button type="button" className="button outline" onClick={() => navigate('profile')}>
                        {isLawyer ? 'Editar perfil profesional' : 'Editar perfil'} <ArrowRight size={16} />
                      </button>
                      <button
                        type="button"
                        className="button"
                        style={{ background: '#722f37', borderColor: '#722f37', color: '#fff' }}
                        onClick={props.onLogout}
                      >
                        <LogOut size={16} /> Cerrar sesión
                      </button>
                    </div>
                  </section>

                  <section className="panel narrow">
                    <h2>Notificaciones y alertas</h2>
                    <p style={{ color: 'var(--muted)', fontSize: '13px', marginBottom: '18px' }}>
                      Personaliza cómo y cuándo te informamos sobre novedades en MatchJurídico.
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={notifPrefs.newCases}
                          onChange={(e) => updateNotifPref('newCases', e.target.checked)}
                        />
                        <span>Avisarme cuando se publique un caso relevante en mis áreas</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={notifPrefs.messagesAndProposals}
                          onChange={(e) => updateNotifPref('messagesAndProposals', e.target.checked)}
                        />
                        <span>Notificaciones instantáneas de mensajes y propuestas</span>
                      </label>
                    </div>
                  </section>
                </>
              ) : view === 'pagos' ? (
                (() => {
                  const fmtCop = (n: number) =>
                    new Intl.NumberFormat('es-CO', {
                      style: 'currency',
                      currency: 'COP',
                      maximumFractionDigits: 0,
                    }).format(n);
                  const acceptedItems = isLawyer
                    ? items.filter((it) => it.status === 'accepted')
                    : items.filter((it) => it.accepted_proposal);
                  const pendingItems = isLawyer
                    ? items.filter((it) => it.status === 'pending')
                    : items.filter((it) => Number(it.pending_proposals_count || 0) > 0);
                  const agreedTotal = isLawyer
                    ? acceptedItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0)
                    : acceptedItems.reduce((sum, it) => sum + (Number(it.accepted_proposal?.amount) || 0), 0);
                  const pendingTotal = isLawyer
                    ? pendingItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0)
                    : 0;
                  return (
                    <>
                      <div className="page-heading">
                        <div>
                          <span className="overline">HONORARIOS Y ACUERDOS</span>
                          <h1>Honorarios y acuerdos</h1>
                          <p>
                            Resumen real de tus propuestas aceptadas, montos acordados y condiciones de pago documentadas en cada caso.
                          </p>
                        </div>
                      </div>

                      <div className="stat-grid" style={{ marginBottom: '24px' }}>
                        <div>
                          <span>Honorarios acordados</span>
                          <b>{fmtCop(agreedTotal)} COP</b>
                        </div>
                        <div>
                          <span>{isLawyer ? 'En propuestas pendientes' : 'Casos con propuestas pendientes'}</span>
                          <b>{isLawyer ? `${fmtCop(pendingTotal)} COP` : pendingItems.length}</b>
                        </div>
                        <div>
                          <span>Acuerdos activos</span>
                          <b>{acceptedItems.length}</b>
                        </div>
                      </div>

                      <div className="billing-two-col-grid">
                        <div className="billing-side-stack">
                          <section className="panel" style={{ marginBottom: 0 }}>
                            <h2>Acuerdos activos</h2>
                            {loading ? (
                              <p style={{ fontSize: '13.5px', color: '#6a5e60' }}>Cargando tus acuerdos…</p>
                            ) : acceptedItems.length > 0 ? (
                              <div className="proposals-list-table" style={{ marginTop: '12px' }}>
                                {acceptedItems.map((it: any) => {
                                  const amount = Number(it.amount || 0);
                                  const terms = it.payment_terms;
                                  const title = it.case?.title || 'Asunto legal';
                                  const cid = it.case_id;
                                  return (
                                    <div key={it.id} className="proposal-row-item">
                                      <div className="proposal-info">
                                        <h4 className="proposal-case-title">{title}</h4>
                                        <span className="proposal-date">
                                          Acordado: <strong>{fmtCop(amount)} COP</strong>
                                          {terms ? ` · ${terms}` : ''}
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        className="proposal-action-btn"
                                        onClick={() => cid && navigate('cases', cid)}
                                      >
                                        Ver caso →
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p style={{ fontSize: '13.5px', color: '#6a5e60', lineHeight: 1.6, margin: 0 }}>
                                Cuando un cliente acepte tu propuesta en un caso, el acuerdo aparecerá aquí con su monto, alcance y condiciones de pago.
                              </p>
                            )}
                          </section>

                          {pendingItems.length > 0 && (
                            <section className="panel" style={{ marginBottom: 0 }}>
                              <h2>Propuestas en revisión por clientes ({pendingItems.length})</h2>
                              <div className="proposals-list-table" style={{ marginTop: '12px' }}>
                                {pendingItems.map((it: any) => (
                                  <div key={it.id} className="proposal-row-item">
                                    <div className="proposal-info">
                                      <h4 className="proposal-case-title">{it.case?.title || 'Asunto legal'}</h4>
                                      <span className="proposal-date">
                                        Propuesta enviada: <strong>{fmtCop(Number(it.amount || 0))} COP</strong>
                                        {it.days ? ` · ${it.days} días estimados` : ''}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      className="proposal-action-btn"
                                      onClick={() => it.case_id && navigate('cases', it.case_id)}
                                    >
                                      Abrir →
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </section>
                          )}
                        </div>

                        <aside className="billing-side-stack">
                          <div className="trust-side-card warm">
                            <h3>
                              <ShieldCheck size={17} style={{ color: '#6b2d3e' }} /> Transparencia en tus acuerdos
                            </h3>
                            <p>
                              Cada propuesta aceptada genera una Hoja de Acuerdo clara con el alcance, las exclusiones, el plazo estimado y la forma de pago pactada.
                            </p>
                            <ul className="privacy-pillars-list">
                              <li>
                                <CheckCircle2 size={15} />
                                <span>Honorarios pactados directamente entre profesional y cliente sin comisiones ocultas.</span>
                              </li>
                              <li>
                                <CheckCircle2 size={15} />
                                <span>Respaldo documental descargable en PDF desde el expediente del caso.</span>
                              </li>
                            </ul>
                            <div style={{ marginTop: '18px' }}>
                              <button
                                type="button"
                                className="button small"
                                style={{ width: '100%' }}
                                onClick={() => navigate('marketplace')}
                              >
                                Explorar casos disponibles <ArrowRight size={15} />
                              </button>
                            </div>
                          </div>
                        </aside>
                      </div>
                    </>
                  );
                })()
              ) : view === 'admin' ? (
                <AdminPanel
                  data={admin}
                  loading={loading}
                  busy={busy}
                  run={run}
                  onRefresh={() => setRevision((n) => n + 1)}
                  onNotice={onNotice}
                />
              ) : (
                <>
                  <div className="page-heading">
                    <div>
                      <span className="overline">
                        {view === 'marketplace'
                          ? 'OPORTUNIDADES EN COLOMBIA'
                          : isLawyer
                          ? 'GESTIÓN DE EXPEDIENTES'
                          : 'TUS EXPEDIENTES Y ACUERDOS'}
                      </span>
                      <h1>
                        {view === 'marketplace'
                          ? 'Casos disponibles'
                          : isLawyer
                          ? 'Mis casos y solicitudes'
                          : 'Mis casos'}
                      </h1>
                      <p>
                        {view === 'marketplace'
                          ? 'Explora casos publicados de forma anónima y solicita acceso a los que encajen con tu especialidad.'
                          : isLawyer
                          ? 'Haz seguimiento a los expedientes en curso, accesos autorizados y solicitudes pendientes.'
                          : 'Consulta el avance de tus expedientes, documentos privados, solicitudes de abogados y acuerdos.'}
                      </p>
                    </div>
                  </div>
                  {isLawyer && p.verification !== 'verified' ? (
                    <div className="verification-card">
                      <ShieldCheck size={35} />
                      <h2>Vamos a conocerte mejor.</h2>
                      <p>
                        Tu perfil está {p.verification === 'rejected' ? 'pendiente de ajustes' : 'en revisión'}. En
                        cuanto comprobemos tu habilitación, podrás explorar casos y enviar propuestas.
                      </p>
                      {p.verification_note && <p>{p.verification_note}</p>}
                      <button className="button outline" onClick={() => navigate('profile')}>
                        Revisar mi perfil <ArrowRight size={17} />
                      </button>
                    </div>
                  ) : (
                    <>
                      {view === 'cases' && !isLawyer && (
                        <div className="cases-filter-bar" role="tablist" aria-label="Filtrar mis casos por estado">
                          {[
                            { id: 'all', label: 'Todos', count: items.length },
                            { id: 'draft', label: 'Borradores', count: items.filter((c) => c.status === 'draft').length },
                            {
                              id: 'published',
                              label: 'Recibiendo propuestas',
                              count: items.filter((c) => ['published', 'review'].includes(c.status)).length,
                            },
                            { id: 'engaged', label: 'En acompañamiento', count: items.filter((c) => c.status === 'engaged').length },
                          ].map((tabItem) => (
                            <button
                              key={tabItem.id}
                              type="button"
                              role="tab"
                              aria-selected={clientCaseFilter === tabItem.id}
                              className={`cases-filter-pill ${clientCaseFilter === tabItem.id ? 'active' : ''}`}
                              onClick={() => setClientCaseFilter(tabItem.id as any)}
                            >
                              {tabItem.label}
                              <span>{tabItem.count}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {view === 'cases' && isLawyer && (
                        <div className="cases-filter-bar" role="tablist" aria-label="Filtrar casos por etapa">
                          {[
                            { id: 'all', label: 'Todos', count: items.length },
                            { id: 'engaged', label: 'En curso', count: items.filter((c) => c.status === 'engaged').length },
                            {
                              id: 'granted',
                              label: 'Con acceso',
                              count: items.filter((c) => c.access_state === 'granted' && c.status !== 'engaged').length,
                            },
                            {
                              id: 'requested',
                              label: 'Solicitudes',
                              count: items.filter((c) => c.access_state === 'requested').length,
                            },
                          ].map((tabItem) => (
                            <button
                              key={tabItem.id}
                              type="button"
                              role="tab"
                              aria-selected={pipelineFilter === tabItem.id}
                              className={`cases-filter-pill ${pipelineFilter === tabItem.id ? 'active' : ''}`}
                              onClick={() => setPipelineFilter(tabItem.id as any)}
                            >
                              {tabItem.label}
                              <span>{tabItem.count}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="list-toolbar">
                        <div className="search">
                          <Search size={18} />
                          <input
                            aria-label="Buscar casos"
                            placeholder="Busca por asunto o ciudad"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                          />
                        </div>
                        <select
                          aria-label="Filtrar especialidad"
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                        >
                          <option value="">Todas las áreas</option>
                          {categories.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                        <button
                          className="text-button"
                          disabled={refreshing}
                          onClick={() => setRevision((n) => n + 1)}
                        >
                          {refreshing ? 'Actualizando…' : 'Actualizar'}
                        </button>
                      </div>
                      {loading ? (
                        <div className="skeleton-list" aria-label="Cargando casos">
                          <div />
                          <div />
                        </div>
                      ) : (
                        <div className="cases-workspace-layout">
                          <div className="cases-workspace-main">
                            {filtered.length ? (
                              <div className="cases-exec-stack">
                                {filtered.map((c) => {
                                  const statusKey = c.access_state || c.status || 'draft';
                                  const docsCount = Number(c.documents_count || 0);
                                  const reqsCount = Number(c.requests_count || 0);
                                  const propsCount = Number(c.proposals_count || 0);
                                  const dateStr = c.created_at
                                    ? new Date(c.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
                                    : '';
                                  const stageIndex =
                                    c.status === 'engaged' || c.status === 'closed'
                                      ? 4
                                      : propsCount > 0
                                      ? 3
                                      : reqsCount > 0
                                      ? 2
                                      : c.status === 'published' || c.status === 'review'
                                      ? 1
                                      : 0;
                                  const ctaLabel =
                                    view === 'marketplace'
                                      ? 'Revisar caso'
                                      : c.status === 'draft'
                                      ? 'Completar borrador'
                                      : propsCount > 0 && c.status !== 'engaged'
                                      ? `Revisar ${propsCount === 1 ? 'propuesta' : `${propsCount} propuestas`}`
                                      : c.status === 'engaged'
                                      ? 'Ver acompañamiento'
                                      : 'Abrir expediente';

                                  return (
                                    <button
                                      key={c.id || c.case_id}
                                      className="case-card-exec"
                                      onClick={() => navigate(view === 'marketplace' ? 'marketplace' : 'cases', c.id || c.case_id)}
                                    >
                                      <div className="case-card-exec-top">
                                        <div className="case-card-exec-badges">
                                          <span className={`case-status-badge status-${statusKey}`}>
                                            <span className="dot" />
                                            {view === 'marketplace'
                                              ? c.urgency === 'urgent'
                                                ? 'Atención pronta'
                                                : 'Abierto'
                                              : statusLabels[statusKey] || 'Activo'}
                                          </span>
                                          <span className="case-area-chip">{c.category || 'General'}</span>
                                        </div>
                                        {dateStr && <span className="case-card-exec-date">Creado {dateStr}</span>}
                                      </div>

                                      <h3>{c.title}</h3>
                                      {(c.summary || c.public_summary) && (
                                        <p className="case-card-exec-summary">{c.summary || c.public_summary}</p>
                                      )}

                                      {!isLawyer && view === 'cases' && (
                                        <div className="case-mini-progress" aria-label="Etapa del caso">
                                          {['Borrador', 'Publicado', 'Interesados', 'Propuestas', 'En curso'].map((lbl, idx) => (
                                            <div
                                              key={lbl}
                                              className={`case-mini-step ${idx <= stageIndex ? 'done' : ''} ${idx === stageIndex ? 'current' : ''}`}
                                            >
                                              <span className="case-mini-bar" />
                                              <small>{lbl}</small>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      <div className="case-card-meta-strip">
                                        <span className="case-card-meta-chip">
                                          <FileText size={13} />
                                          {docsCount} {docsCount === 1 ? 'documento' : 'documentos'}
                                        </span>
                                        {view === 'marketplace' ? (
                                          <span className={`case-card-meta-chip ${propsCount === 0 ? 'highlight' : ''}`}>
                                            <Users size={13} />
                                            {propsCount === 0
                                              ? 'Sé el primero en postularte'
                                              : `${propsCount} ${propsCount === 1 ? 'propuesta' : 'propuestas'}`}
                                          </span>
                                        ) : !isLawyer ? (
                                          <>
                                            <span className={`case-card-meta-chip ${reqsCount > 0 ? 'highlight' : ''}`}>
                                              <Users size={13} />
                                              {reqsCount} {reqsCount === 1 ? 'interesado' : 'interesados'}
                                            </span>
                                            <span className={`case-card-meta-chip ${propsCount > 0 ? 'highlight' : ''}`}>
                                              <BriefcaseBusiness size={13} />
                                              {propsCount} {propsCount === 1 ? 'propuesta' : 'propuestas'}
                                            </span>
                                          </>
                                        ) : null}
                                      </div>

                                      <div className="case-card-exec-footer">
                                        <span className="case-card-exec-loc">
                                          <MapPin size={13} />
                                          {c.city || 'Colombia'}
                                        </span>
                                        <span className="case-card-cta-label">
                                          {ctaLabel} <ArrowRight size={15} />
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <Empty
                                title={
                                  query || category
                                    ? 'No encontramos coincidencias'
                                    : view === 'marketplace'
                                    ? 'Los próximos casos aparecerán aquí'
                                    : isLawyer
                                    ? 'Aquí empiezan tus oportunidades'
                                    : 'Crea tu primer expediente privado'
                                }
                                text={
                                  query || category
                                    ? 'Prueba con otra búsqueda o especialidad.'
                                    : view === 'marketplace'
                                    ? 'Vuelve pronto para conocer nuevos asuntos publicados.'
                                    : isLawyer
                                    ? 'Explora los casos disponibles y solicita acceso a los que encajen con tu especialidad.'
                                    : 'Cuéntanos tu situación en tus propias palabras y recibe propuestas por escrito de abogados verificados.'
                                }
                                action={
                                  !isLawyer ? (
                                    <button className="button" onClick={() => setCreate(true)}>
                                      Empezar mi caso <ArrowRight size={17} />
                                    </button>
                                  ) : undefined
                                }
                              />
                            )}
                          </div>

                          <aside className="cases-workspace-rail">
                            {(() => {
                              const caseWithProps = items.find((c) => Number(c.proposals_count || 0) > 0 && c.status !== 'engaged');
                              const caseWithReqs = items.find((c) => Number(c.requests_count || 0) > 0 && c.status === 'published');
                              const draftTarget = items.find((c) => c.status === 'draft');
                              const nextDesc = isLawyer
                                ? 'Revisa los casos publicados recientemente y solicita acceso a los que coincidan con tus áreas.'
                                : caseWithProps
                                ? `Tienes propuestas listas para revisar en "${caseWithProps.title}".`
                                : caseWithReqs
                                ? `Hay abogados interesados en "${caseWithReqs.title}". Revisa sus perfiles o conversa primero.`
                                : draftTarget
                                ? `Tu borrador "${draftTarget.title}" está listo para completar y publicar.`
                                : items.length > 0
                                ? 'Invita directamente a especialistas verificados del directorio para agilizar propuestas.'
                                : 'Describe tu situación en privado y recibe propuestas claras por escrito.';
                              const nextLabel = isLawyer
                                ? 'Ver casos'
                                : caseWithProps
                                ? 'Ver propuesta'
                                : caseWithReqs
                                ? 'Ver caso'
                                : draftTarget
                                ? 'Continuar'
                                : items.length > 0
                                ? 'Abogados'
                                : 'Empezar';
                              const nextAction = () => {
                                if (isLawyer) navigate('marketplace');
                                else if (caseWithProps) navigate('cases', caseWithProps.id);
                                else if (caseWithReqs) navigate('cases', caseWithReqs.id);
                                else if (draftTarget) navigate('cases', draftTarget.id);
                                else if (items.length > 0) navigate('directory');
                                else setCreate(true);
                              };
                              return (
                                <section className="ed-next-action-card" aria-label="Tu próxima acción">
                                  <div className="ed-next-action-left">
                                    <Zap size={18} className="ed-next-action-icon" />
                                    <div>
                                      <h3>Tu próxima acción</h3>
                                      <p>{nextDesc}</p>
                                    </div>
                                  </div>
                                  <button type="button" className="ed-next-action-cta" onClick={nextAction}>
                                    {nextLabel}
                                  </button>
                                </section>
                              );
                            })()}

                            <div className="ed-card" style={{ padding: '20px 22px' }}>
                              <div className="ed-card-head" style={{ marginBottom: '12px' }}>
                                <h3 className="ed-card-title" style={{ fontSize: '15px' }}>
                                  Resumen de tu espacio
                                </h3>
                              </div>
                              <div className="rail-kpi-grid" style={{ marginTop: 0 }}>
                                <div className="rail-kpi-cell">
                                  <span>{view === 'marketplace' ? 'Disponibles' : 'Total casos'}</span>
                                  <b>{items.length}</b>
                                </div>
                                <div className="rail-kpi-cell">
                                  <span>{isLawyer ? 'En curso' : 'Publicados'}</span>
                                  <b>
                                    {isLawyer
                                      ? items.filter((c) => c.status === 'engaged').length
                                      : items.filter((c) => ['published', 'review'].includes(c.status)).length}
                                  </b>
                                </div>
                                <div className="rail-kpi-cell">
                                  <span>{isLawyer ? 'Con acceso' : 'Propuestas'}</span>
                                  <b>
                                    {isLawyer
                                      ? items.filter((c) => c.access_state === 'granted').length
                                      : items.reduce((s, c) => s + Number(c.proposals_count || 0), 0)}
                                  </b>
                                </div>
                                <div className="rail-kpi-cell">
                                  <span>Documentos</span>
                                  <b>{items.reduce((s, c) => s + Number(c.documents_count || 0), 0)}</b>
                                </div>
                              </div>
                            </div>

                            <div className="ed-card" style={{ padding: '20px 22px' }}>
                              <div className="ed-card-head" style={{ marginBottom: '12px' }}>
                                <h3 className="ed-card-title" style={{ fontSize: '15px' }}>
                                  <Lock size={15} /> {isLawyer ? 'Buenas prácticas' : 'Privacidad y control'}
                                </h3>
                              </div>
                              <div className="ed-privacy-strip">
                                <CheckCircle2 size={14} />
                                <span>
                                  {isLawyer ? 'Profesional verificado ante el CSJ' : 'Expedientes anónimos bajo tu control'}
                                </span>
                              </div>
                              <ul className="ed-check-list">
                                {isLawyer ? (
                                  <>
                                    <li>
                                      <CheckCircle2 size={13} />
                                      <span>Envía una nota concreta explicando tu experiencia en casos similares.</span>
                                    </li>
                                    <li>
                                      <CheckCircle2 size={13} />
                                      <span>Detalla alcance, exclusiones y tiempos claros en tu propuesta.</span>
                                    </li>
                                  </>
                                ) : (
                                  <>
                                    <li>
                                      <CheckCircle2 size={13} />
                                      <span><strong>Visible de forma anónima:</strong> área, ciudad y resumen aprobado.</span>
                                    </li>
                                    <li>
                                      <CheckCircle2 size={13} />
                                      <span><strong>Bajo autorización:</strong> tu identidad, relato detallado y documentos.</span>
                                    </li>
                                  </>
                                )}
                              </ul>
                              <div style={{ marginTop: '14px' }}>
                                <button
                                  type="button"
                                  className="case-ed-secondary-btn"
                                  style={{ width: '100%', justifyContent: 'center' }}
                                  onClick={() => navigate(isLawyer ? 'marketplace' : 'directory')}
                                >
                                  {isLawyer ? 'Explorar casos disponibles' : 'Explorar abogados verificados'}{' '}
                                  <ArrowRight size={14} />
                                </button>
                              </div>
                            </div>
                          </aside>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
              {loadError && (
                <div className="notice-panel error" role="alert">
                  {loadError}
                  <button className="text-button" onClick={() => setRevision((n) => n + 1)}>
                    Reintentar
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
      {create && (
        <CaseIntake ownerId={props.session.user.id}
          signedIn
          onClose={() => setCreate(false)}
          onGoToDashboard={(id) => {
            setCreate(false);
            if (id) navigate('cases', id);
            else navigate('cases');
          }}
          onReady={async (data) => {
            const id = await importIntake(props.session.user.id, onNotice, data, true);
            navigate('cases', id);
            setRevision((n) => n + 1);
            return id;
          }}
        />
      )}
      {inviteLawyer && (
        <InviteModal
          lawyer={inviteLawyer}
          cases={userCasesCache}
          loadingCases={!dataCacheRef.current.cases && loading}
          onClose={() => setInviteLawyer(null)}
          onSendInvite={async (cid, lid) => {
            await api(`professionals/${lid}/invite`, 'POST', { case_id: cid });
            onNotice(`¡Invitación enviada a ${inviteLawyer.name}!`);
          }}
          onCreateCase={() => {
            setInviteLawyer(null);
            setCreate(true);
          }}
        />
      )}
      {!isLawyer && (
        <nav className="mobile-bottom-nav" aria-label="Navegación principal móvil">
          <button
            type="button"
            className={!assistantOpen && view === 'welcome' && !caseId ? 'is-active' : ''}
            onClick={() => {
              setAssistantOpen(false);
              setChatOpen(false);
              setChatTarget(null);
              navigate('welcome');
            }}
          >
            <Home size={20} />
            <span>Inicio</span>
          </button>
          <button
            type="button"
            className={!assistantOpen && (view === 'cases' || Boolean(caseId)) ? 'is-active' : ''}
            onClick={() => {
              setAssistantOpen(false);
              setChatOpen(false);
              setChatTarget(null);
              navigate('cases');
            }}
          >
            <span className="mobile-tab-icon-wrap">
              <FolderOpen size={20} />
              {userCasesCache.length > 0 && (
                <b className="mobile-tab-badge soft">{userCasesCache.length}</b>
              )}
            </span>
            <span>Casos</span>
          </button>
          <button
            type="button"
            className={!assistantOpen && view === 'directory' && !caseId ? 'is-active' : ''}
            onClick={() => {
              setAssistantOpen(false);
              setChatOpen(false);
              setChatTarget(null);
              setSelectedLawyerId('');
              setDirectorySearch('');
              setDirectoryCategory('');
              navigate('directory');
            }}
          >
            <Users size={20} />
            <span>Abogados</span>
          </button>
          <button
            type="button"
            className={!assistantOpen && view === 'messages' && !caseId ? 'is-active' : ''}
            onClick={() => {
              setAssistantOpen(false);
              setChatOpen(false);
              setChatTarget(null);
              navigate('messages');
            }}
          >
            <span className="mobile-tab-icon-wrap">
              <MessageCircle size={20} />
              {unreadMsgCount > 0 && (
                <b className="mobile-tab-badge">{unreadMsgCount > 9 ? '9+' : unreadMsgCount}</b>
              )}
            </span>
            <span>Mensajes</span>
          </button>
          <button
            type="button"
            className={assistantOpen ? 'is-active' : ''}
            onClick={() => {
              setChatOpen(false);
              setChatTarget(null);
              setAssistantOpen((v) => !v);
            }}
          >
            <Sparkles size={20} />
            <span>Asistente</span>
          </button>
        </nav>
      )}
      {floatingDock}
    </div>
  );
}

export function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <FolderOpen size={31} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}
