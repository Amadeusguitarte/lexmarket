'use client';

import React, { useState } from 'react';
import {
  Bell,
  Bookmark,
  Briefcase,
  Check,
  ChevronDown,
  CreditCard,
  FileText,
  Folder,
  HelpCircle,
  Home,
  Lock,
  MessageSquare,
  Search,
  Settings,
  Sparkles,
  User,
  X,
  ArrowRight,
  Upload,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  AlertCircle,
  Building2,
  GraduationCap,
  Clock,
  Scale,
  RotateCcw,
  Link2,
} from 'lucide-react';
import { type LinkedInProfileData } from '@/lib/linkedin';
import { openLinkedInOAuthPopup } from '@/lib/oauth';
import Toast from './Toast';
import { Brand } from './Landing';
import LawyerSidebar from './LawyerSidebar';

export interface LawyerOnboardingProps {
  initialLawyerName?: string;
  initialAvatar?: string;
  initialProfile?: any;
  initialLinkedInSynced?: boolean;
  targetStep?: number;
  activeMenu?: string;
  onNavigate?: (route: string) => void;
  onSaveProfile?: (profileData: any) => Promise<void>;
  onOpenCase?: (caseId: string) => void;
  onLogout?: () => void;
}

export function LinkedInOfficialIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
    </svg>
  );
}

export function MatchJuridicoScaleLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#68232c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/>
      <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/>
      <path d="M7 21h10"/>
      <path d="M12 3v18"/>
      <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>
    </svg>
  );
}
export const LexMarketScaleLogo = MatchJuridicoScaleLogo;

function getInitials(name?: string) {
  if (!name || name === 'Abogado' || name.trim() === '') return 'AB';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const ONBOARDING_STORAGE_KEY = 'lexmarket.lawyer_onboarding_state';

function loadSavedOnboardingState() {
  if (typeof window === 'undefined') return null;
  try {
    if (localStorage.getItem('lexmarket.lawyer_onboarding_reset') === 'true') {
      return null;
    }
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export default function LawyerOnboardingDashboard({
  initialLawyerName = '',
  initialAvatar = '',
  initialProfile,
  initialLinkedInSynced = false,
  targetStep,
  activeMenu: activeMenuProp = 'perfil',
  onNavigate,
  onSaveProfile,
  onOpenCase,
  onLogout,
}: LawyerOnboardingProps) {
  // State for active sidebar menu
  const [activeMenu, setActiveMenu] = useState(activeMenuProp);

  // Load saved state once
  const [lawyerName, setLawyerName] = useState<string>(() => {
    const saved = loadSavedOnboardingState();
    if (saved?.lawyerName && saved.lawyerName !== 'Abogado' && saved.lawyerName !== 'Juan Pérez') return saved.lawyerName;
    if (saved?.profileForm?.name && saved.profileForm.name !== 'Abogado' && saved.profileForm.name !== 'Juan Pérez') return saved.profileForm.name;
    if (initialLawyerName && initialLawyerName !== 'Juan Pérez' && initialLawyerName !== 'Abogado') return initialLawyerName;
    if (initialProfile?.name && initialProfile.name !== 'Abogado' && initialProfile.name !== 'Juan Pérez') return initialProfile.name;
    return 'Abogado';
  });

  const [avatarUrl, setAvatarUrl] = useState<string>(() => {
    const saved = loadSavedOnboardingState();
    if (saved?.avatarUrl) return saved.avatarUrl;
    if (saved?.profileForm?.avatar_url) return saved.profileForm.avatar_url;
    if (initialAvatar && !initialAvatar.includes('juan-perez')) return initialAvatar;
    if (initialProfile?.avatar_url) return initialProfile.avatar_url;
    return '';
  });

  const [linkedInSynced, setLinkedInSynced] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem('lexmarket.lawyer_onboarding_reset') === 'true') {
          return false;
        }
        const flag = localStorage.getItem('lexmarket.lawyer_linkedin_connected');
        if (flag === 'true') return true;
        if (flag === 'false') return false;
        const saved = loadSavedOnboardingState();
        if (saved?.linkedInSynced) return true;
        if (saved?.profileForm?.linkedin_url) return true;
        const imported = localStorage.getItem('lexmarket.imported_linkedin_profile');
        if (imported) return true;
      } catch {}
    }
    if (initialProfile?.linkedin_url) return true;
    return Boolean(initialLinkedInSynced);
  });

  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [isLinkedInModalOpen, setIsLinkedInModalOpen] = useState(false);
  const [modalLinkedInUrl, setModalLinkedInUrl] = useState('');
  const [isEditingInlineLinkedIn, setIsEditingInlineLinkedIn] = useState(false);
  const [inlineLinkedInUrl, setInlineLinkedInUrl] = useState('');

  const [connectedLinkedInPresentation, setConnectedLinkedInPresentation] = useState<{
    name: string;
    avatar_url: string;
    email?: string;
    linkedin_url: string;
  } | null>(null);

  const [workExperience, setWorkExperience] = useState<Array<{
    title: string;
    company: string;
    start_date?: string;
    end_date?: string;
    description?: string;
  }>>(() => {
    const saved = loadSavedOnboardingState();
    return Array.isArray(saved?.workExperience) ? saved.workExperience : [];
  });

  const [syncingLinkedIn, setSyncingLinkedIn] = useState(false);
  const [customLinkedInUrl, setCustomLinkedInUrl] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [submittedForReview, setSubmittedForReview] = useState(false);

  const [currentStep, setCurrentStep] = useState<number>(() => {
    if (typeof targetStep === 'number' && targetStep >= 1 && targetStep <= 6) {
      return targetStep;
    }
    const saved = loadSavedOnboardingState();
    if (typeof saved?.currentStep === 'number' && saved.currentStep >= 1 && saved.currentStep <= 6) {
      return saved.currentStep;
    }
    return 1;
  });

  React.useEffect(() => {
    if (typeof targetStep === 'number' && targetStep >= 1 && targetStep <= 6) {
      setCurrentStep(targetStep);
    }
  }, [targetStep]);

  // Form step data: License & Honorarios are strictly EMPTY until manually provided!
  const [profileForm, setProfileForm] = useState(() => {
    const saved = loadSavedOnboardingState();
    const sf = saved?.profileForm || {};
    return {
      name: sf.name || (initialLawyerName && initialLawyerName !== 'Juan Pérez' ? initialLawyerName : (initialProfile?.name || 'Abogado')),
      city: sf.city || initialProfile?.city || 'Bogotá, D.C.',
      license: sf.license || initialProfile?.license || '',
      specialties: Array.isArray(sf.specialties) ? sf.specialties : (Array.isArray(initialProfile?.specialties) ? initialProfile.specialties : []),
      years_of_experience: typeof sf.years_of_experience === 'number' ? sf.years_of_experience : (typeof initialProfile?.years_of_experience === 'number' ? initialProfile.years_of_experience : 0),
      education: sf.education || initialProfile?.education || '',
      bio: sf.bio || initialProfile?.bio || '',
      rate_hourly: sf.rate_hourly || initialProfile?.rate_hourly || '',
      modality: sf.modality || initialProfile?.modality || '',
      linkedin_url: sf.linkedin_url || initialProfile?.linkedin_url || '',
    };
  });

  const [oauthAvailable, setOauthAvailable] = useState<boolean>(false);

  const isLinkedInConnected = Boolean(
    linkedInSynced ||
    (profileForm.linkedin_url && profileForm.linkedin_url.trim().length > 0) ||
    (initialProfile?.linkedin_url && initialProfile.linkedin_url.trim().length > 0) ||
    (typeof window !== 'undefined' && (
      localStorage.getItem('lexmarket.lawyer_linkedin_connected') === 'true' ||
      localStorage.getItem('lexmarket.imported_linkedin_profile') !== null
    ))
  );

  React.useEffect(() => {
    if (initialProfile?.avatar_url !== undefined) {
      setAvatarUrl(initialProfile.avatar_url || '');
    }
  }, [initialProfile?.avatar_url]);

  React.useEffect(() => {
    fetch('/api/linkedin/auth')
      .then(res => res.json())
      .then(data => {
        if (data && data.configured && data.url) {
          setOauthAvailable(true);
        }
      })
      .catch(() => setOauthAvailable(false));
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };



  // Stepper completion checks based on updated step order:
  // 1: Datos básicos | 2: Biografía y experiencia | 3: Áreas | 4: Honorarios | 5: Tarjeta profesional CSJ | 6: Verificación
  const isStepCompleted = (num: number): boolean => {
    switch (num) {
      case 1:
        return Boolean(profileForm.name.trim() && profileForm.name !== 'Abogado' && profileForm.city.trim());
      case 2:
        return Boolean(
          profileForm.years_of_experience > 0 ||
          profileForm.education.trim().length > 0 ||
          profileForm.bio.trim().length > 0
        );
      case 3:
        return profileForm.specialties.length > 0;
      case 4:
        return Boolean(profileForm.rate_hourly.trim().length > 0 && profileForm.modality.trim().length > 0);
      case 5:
        // Tarjeta profesional CSJ: strictly manual, minimum 4 characters
        return Boolean(profileForm.license.trim().length >= 4);
      case 6:
        return false;
      default:
        return false;
    }
  };

  // Progress percentage dynamically calculated based on genuinely completed steps
  const calculateProgress = (): number => {
    let completed = 0;
    if (isStepCompleted(1)) completed++;
    if (isStepCompleted(2)) completed++;
    if (isStepCompleted(3)) completed++;
    if (isStepCompleted(4)) completed++;
    if (isStepCompleted(5)) completed++;
    return Math.max(15, Math.min(100, Math.round((completed / 5) * 100)));
  };

  const progress = calculateProgress();

  const applyImportedLinkedInProfile = async (profileData: LinkedInProfileData) => {
    const importedName = profileData.name || lawyerName;
    const importedAvatar = profileData.avatar_url || avatarUrl;
    const importedBio = profileData.bio || profileForm.bio || '';
    const importedEducation = profileData.education || profileForm.education || '';
    const importedSpecialties = (profileData.specialties && Array.isArray(profileData.specialties) && profileData.specialties.length > 0)
      ? profileData.specialties
      : profileForm.specialties;
    const importedYears = typeof profileData.years_of_experience === 'number' && profileData.years_of_experience > 0
      ? profileData.years_of_experience
      : profileForm.years_of_experience;
    const positions = (profileData.positions && Array.isArray(profileData.positions) && profileData.positions.length > 0)
      ? profileData.positions
      : [];
    const importedLinkedInUrl = profileData.linkedin_url || customLinkedInUrl.trim() || profileForm.linkedin_url || '';
    setModalLinkedInUrl(importedLinkedInUrl);
    setInlineLinkedInUrl(importedLinkedInUrl);

    setLawyerName(importedName);
    if (importedAvatar) setAvatarUrl(importedAvatar);
    setWorkExperience(positions);

    const updatedForm = {
      ...profileForm,
      name: importedName,
      bio: importedBio,
      education: importedEducation,
      years_of_experience: importedYears,
      specialties: importedSpecialties,
      linkedin_url: importedLinkedInUrl,
    };

    setProfileForm(updatedForm);
    setLinkedInSynced(true);
    setIsLinkedInModalOpen(false);
    setCurrentStep(1); // Stay on Step 1!

    try {
      localStorage.removeItem('lexmarket.lawyer_onboarding_reset');
      localStorage.setItem('lexmarket.lawyer_linkedin_connected', 'true');
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
        linkedInSynced: true,
        lawyerName: importedName,
        avatarUrl: importedAvatar,
        currentStep: 1,
        profileForm: updatedForm,
        workExperience: positions,
      }));
    } catch {}

    // Present clean presentation modal with verified photo, name, and clickable link to LinkedIn
    setConnectedLinkedInPresentation({
      name: importedName,
      avatar_url: importedAvatar,
      email: profileData.email,
      linkedin_url: importedLinkedInUrl,
    });

    if (onSaveProfile) {
      try {
        await onSaveProfile({
          ...updatedForm,
          avatar_url: importedAvatar,
          role: 'lawyer',
        });
      } catch {}
    }

    showToast(`✓ LinkedIn conectado: foto y nombre de ${importedName.split(' ')[0]} asociados`);
  };

  const handleResetOnboarding = React.useCallback(async () => {
    try {
      localStorage.removeItem('lexmarket.lawyer_linkedin_connected');
      localStorage.removeItem(ONBOARDING_STORAGE_KEY);
      localStorage.removeItem('lexmarket.imported_linkedin_profile');
      localStorage.setItem('lexmarket.lawyer_onboarding_reset', 'true');
    } catch {}

    setLinkedInSynced(false);
    setLawyerName('Abogado');
    setAvatarUrl('');
    setCurrentStep(1);
    setWorkExperience([]);
    setCustomLinkedInUrl('');
    setModalLinkedInUrl('');
    setIsEditingInlineLinkedIn(false);
    setInlineLinkedInUrl('');
    setConnectedLinkedInPresentation(null);

    const resetForm = {
      name: '',
      city: 'Bogotá, D.C.',
      license: '',
      specialties: [],
      years_of_experience: 0,
      education: '',
      bio: '',
      rate_hourly: '',
      modality: '',
      linkedin_url: '',
    };
    setProfileForm(resetForm);

    if (onSaveProfile) {
      try {
        await onSaveProfile({
          ...resetForm,
          role: 'lawyer',
          avatar_url: '',
        });
      } catch {}
    }

    showToast('Proceso reiniciado. Puedes comenzar desde el Paso 1.');
  }, [onSaveProfile]);

  const handleConfirmLinkedInPresentation = async () => {
    const finalUrl = modalLinkedInUrl.trim();
    const updatedForm = {
      ...profileForm,
      ...(finalUrl ? { linkedin_url: finalUrl } : {}),
    };
    if (finalUrl) {
      setProfileForm(updatedForm);
    }
    setConnectedLinkedInPresentation(null);
    setCurrentStep(1); // Stay on Step 1!

    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
        linkedInSynced: true,
        lawyerName,
        avatarUrl,
        currentStep: 1,
        profileForm: updatedForm,
        workExperience,
      }));
    } catch {}

    if (onSaveProfile) {
      try {
        await onSaveProfile({
          ...updatedForm,
          avatar_url: avatarUrl,
          role: 'lawyer',
        });
      } catch {}
    }

    if (finalUrl) {
      showToast('Enlace de LinkedIn vinculado con éxito.');
    }
  };

  // Dedicated client-side hydration effect to restore saved state from localStorage
  const isHydratedRef = React.useRef(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (localStorage.getItem('lexmarket.lawyer_onboarding_reset') === 'true') {
        isHydratedRef.current = true;
        return;
      }
      const isConnected = localStorage.getItem('lexmarket.lawyer_linkedin_connected') === 'true';
      const saved = loadSavedOnboardingState();
      if (isConnected || saved?.linkedInSynced) {
        setLinkedInSynced(true);
      }
      if (saved) {
        if (saved.lawyerName && saved.lawyerName !== 'Abogado' && saved.lawyerName !== 'Juan Pérez') {
          setLawyerName(saved.lawyerName);
        }
        if (saved.avatarUrl) {
          setAvatarUrl(saved.avatarUrl);
        }
        if (typeof saved.currentStep === 'number' && saved.currentStep >= 1 && saved.currentStep <= 6) {
          setCurrentStep(saved.currentStep);
        }
        if (Array.isArray(saved.workExperience) && saved.workExperience.length > 0) {
          setWorkExperience(saved.workExperience);
        }
        if (saved.profileForm) {
          setProfileForm(prev => ({
            ...prev,
            ...saved.profileForm,
            name: (saved.profileForm.name && saved.profileForm.name !== 'Abogado' && saved.profileForm.name !== 'Juan Pérez') ? saved.profileForm.name : prev.name,
            linkedin_url: saved.profileForm.linkedin_url || prev.linkedin_url,
          }));
        }
      }
    } catch {}
    isHydratedRef.current = true;
  }, []);

  // Expose global reset function & handle ?reset=true in query param
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).resetLawyerOnboarding = handleResetOnboarding;
    if (window.location.search.includes('reset=true')) {
      void handleResetOnboarding();
      const cleanUrl = window.location.pathname + window.location.search.replace(/[?&]reset=true/, '').replace(/^&/, '?');
      window.history.replaceState({}, '', cleanUrl || '/');
    }
  }, [handleResetOnboarding]);

  // Auto-sync all changes to localStorage so page reloads never lose progress or LinkedIn connection
  React.useEffect(() => {
    if (typeof window === 'undefined' || !isHydratedRef.current) return;
    try {
      if (localStorage.getItem('lexmarket.lawyer_onboarding_reset') === 'true') {
        return;
      }
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
        linkedInSynced,
        lawyerName,
        avatarUrl,
        currentStep,
        profileForm,
        workExperience,
      }));
      if (linkedInSynced) {
        localStorage.setItem('lexmarket.lawyer_linkedin_connected', 'true');
      }
    } catch {}
  }, [linkedInSynced, lawyerName, avatarUrl, currentStep, profileForm, workExperience]);

  // Official LinkedIn OAuth: opens centered popup window without losing dashboard state
  const handleLinkedInOAuth = async () => {
    setSyncingLinkedIn(true);
    try {
      const profile = await openLinkedInOAuthPopup();
      if (profile) {
        await applyImportedLinkedInProfile(profile);
      }
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancelada') && !msg.toLowerCase().includes('cerrada')) {
        showToast(msg);
      }
    } finally {
      setSyncingLinkedIn(false);
    }
  };

  // Check if profile was saved in localStorage from direct fallback
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem('lexmarket.imported_linkedin_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.name || parsed.avatar_url)) {
          void applyImportedLinkedInProfile(parsed);
        }
      }
    } catch {}
  }, []);

  // LinkedIn Import: brings professional profile ONLY (name, avatar, bio, education)
  // It does NOT fill Tarjeta profesional or specialties!
  const handleLinkedInSync = async (sampleData?: LinkedInProfileData) => {
    setSyncingLinkedIn(true);
    try {
      let importedName = lawyerName;
      let importedAvatar = avatarUrl;
      let importedBio = profileForm.bio;
      let importedEducation = profileForm.education;
      const urlToFetch = customLinkedInUrl.trim();

      if (urlToFetch) {
        try {
          const res = await fetch('/api/linkedin/fetch-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: urlToFetch }),
          });

          if (res.ok) {
            const json = await res.json();
            const profileData = json.profile || json.data;
            if (profileData) {
              if (profileData.name) importedName = profileData.name;
              if (profileData.avatar_url) importedAvatar = profileData.avatar_url;
              if (profileData.bio) importedBio = profileData.bio;
              if (profileData.education) importedEducation = profileData.education;
            }
          } else {
            // Slug parsing fallback from public URL
            const match = urlToFetch.match(/linkedin\.com\/in\/([a-zA-Z0-9_-]+)/i);
            if (match && match[1]) {
              const rawSlug = match[1].replace(/[-_]/g, ' ');
              const cleaned = rawSlug.replace(/\b[a-f0-9]{5,}\b/gi, '').trim();
              importedName = (cleaned || rawSlug).replace(/\b\w/g, l => l.toUpperCase());
            }
          }
        } catch {
          const match = urlToFetch.match(/linkedin\.com\/in\/([a-zA-Z0-9_-]+)/i);
          if (match && match[1]) {
            const rawSlug = match[1].replace(/[-_]/g, ' ');
            const cleaned = rawSlug.replace(/\b[a-f0-9]{5,}\b/gi, '').trim();
            importedName = (cleaned || rawSlug).replace(/\b\w/g, l => l.toUpperCase());
          }
        }
      } else if (sampleData) {
        await applyImportedLinkedInProfile(sampleData);
        return;
      } else {
        // Direct to safe OAuth popup check if no URL was typed
        await handleLinkedInOAuth();
        return;
      }

      await applyImportedLinkedInProfile({
        name: importedName,
        avatar_url: importedAvatar,
        bio: importedBio,
        education: importedEducation,
        linkedin_url: urlToFetch,
      });
    } catch {
      showToast('Hubo un inconveniente al conectar con LinkedIn. Puedes completar tus datos manualmente.');
    } finally {
      setSyncingLinkedIn(false);
    }
  };

  const handleSaveStep = async () => {
    if (currentStep === 6) {
      showToast('¡Perfil enviado a verificación exitosamente!');
      try {
        localStorage.setItem('lexmarket.lawyer_current_step', '6');
        localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
          ...loadSavedOnboardingState(),
          currentStep: 6,
          profileForm,
          linkedInSynced,
          lawyerName,
          avatarUrl,
          workExperience,
        }));
      } catch {}

      if (onSaveProfile) {
        await onSaveProfile({
          ...profileForm,
          role: 'lawyer',
          profileCompletionPercentage: 100,
          profileCurrentStep: 6,
          completedProfileSteps: [1, 2, 3, 4, 5, 6],
          verificationStatus: 'pending',
          profileStatus: 'submitted',
          verification_submitted: true,
        });
      }
      setSubmittedForReview(true);
      return;
    }

    const nextStep = Math.min(currentStep + 1, 6);
    setCurrentStep(nextStep);
    showToast(`Paso ${currentStep} completado`);

    try {
      localStorage.setItem('lexmarket.lawyer_current_step', String(nextStep));
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
        ...loadSavedOnboardingState(),
        currentStep: nextStep,
        profileForm,
        linkedInSynced,
        lawyerName,
        avatarUrl,
        workExperience,
      }));
    } catch {}

    const progressPct = calculateProgress();
    const completedSteps = [1, 2, 3, 4, 5, 6].filter((n) => isStepCompleted(n));

    if (onSaveProfile) {
      await onSaveProfile({
        ...profileForm,
        role: 'lawyer',
        profileCompletionPercentage: progressPct,
        profileCurrentStep: nextStep,
        completedProfileSteps: completedSteps,
        verificationStatus: profileForm.license ? 'pending' : 'unverified',
        profileStatus: 'in_progress',
      });
    }
  };

  const stepsList = [
    { num: 1, label: 'Datos básicos' },
    { num: 2, label: 'Biografía y experiencia' },
    { num: 3, label: 'Áreas de práctica' },
    { num: 4, label: 'Honorarios y modalidad' },
    { num: 5, label: 'Tarjeta profesional CSJ' },
    { num: 6, label: 'Verificación' },
  ];

  return (
    <div className="lawyer-dashboard-shell">
      {/* Toast Notification */}
      <Toast
        className="lawyer-dash-toast"
        message={toastMessage}
        duration={3500}
        onClose={() => setToastMessage('')}
        portal={false}
      />

      {/* Left Sidebar */}
      <LawyerSidebar
        activeMenu={activeMenuProp || activeMenu}
        onNavigate={(route) => {
          setActiveMenu(route);
          if (route === 'perfil') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            onNavigate?.(route);
          }
        }}
        isAdmin={Boolean(initialProfile?.admin)}
        onHelp={() => onNavigate?.('help')}
      />

      {/* Main Container */}
      <div className="lawyer-dash-main-area">
        {/* Top Header */}
        <header className="lawyer-dash-topbar">
          <div className="lawyer-search-box">
            <Search size={18} className="lawyer-search-icon" />
            <input
              type="text"
              placeholder="Buscar casos, áreas de práctica, palabras clave..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="lawyer-search-input"
            />
          </div>

          <div className="lawyer-topbar-right">
            <button
              type="button"
              className="lawyer-bell-btn"
              aria-label="Ir al inicio"
              onClick={() => onNavigate?.('inicio')}
              title="Volver al panel principal"
            >
              <Bell size={20} strokeWidth={1.9} />
            </button>

            <div
              className="lawyer-user-profile-menu"
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setActiveMenu('perfil');
                onNavigate?.('perfil');
              }}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={lawyerName}
                  className="lawyer-avatar-circle"
                />
              ) : (
                <div className="lawyer-avatar-circle lawyer-avatar-fallback">
                  {getInitials(lawyerName)}
                </div>
              )}
              <div className="lawyer-user-names">
                <span className="lawyer-user-fullname">{lawyerName}</span>
                <span className="lawyer-user-role-label">Abogado</span>
              </div>
              <ChevronDown size={16} className="lawyer-chevron-icon" />
            </div>
          </div>
        </header>

        {/* Content View */}
        <main className="lawyer-dash-content">
          {submittedForReview && (
            <div
              className="lawyer-profile-compact-banner submitted-state"
              style={{ marginBottom: '20px' }}
              role="status"
            >
              <div className="banner-left">
                <div className="submitted-badge-icon">
                  <CheckCircle2 size={22} style={{ color: '#047857' }} />
                </div>
                <div>
                  <h3 className="banner-title">¡Recibimos tu solicitud de verificación CSJ!</h3>
                  <p className="banner-subtitle">
                    Nuestro equipo revisará tu tarjeta profesional y te notificará aquí mismo apenas quedes habilitado para enviar propuestas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="banner-cta-btn primary"
                onClick={() => onNavigate?.('inicio')}
              >
                Ir a mi panel principal →
              </button>
            </div>
          )}
          {/* Greeting Hero */}
          <section className="lawyer-welcome-hero">
            <h1 className="lawyer-welcome-title">
              Tu perfil profesional {lawyerName && lawyerName !== 'Abogado' ? `· ${lawyerName}` : ''}
            </h1>
            <p className="lawyer-welcome-desc">
              Completa y verifica tu trayectoria, áreas de práctica y tarjeta profesional para enviar propuestas a clientes en MatchJurídico.
            </p>
          </section>

          {/* Middle 2-Column Grid */}
          <div className="lawyer-onboarding-grid">
            {/* Left Card: Tu perfil profesional */}
            <div id="lawyer-wizard-card" className="lawyer-profile-wizard-card">
              <div className="wizard-card-header">
                <h2 className="wizard-card-title">Tu perfil profesional</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {currentStep === 1 && (
                    <button
                      type="button"
                      onClick={() => setShowResetConfirm(true)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#8c7e72',
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = '#722f37')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = '#8c7e72')}
                      title="Reiniciar onboarding para volver a empezar desde cero"
                    >
                      <RotateCcw size={12} />
                      <span>Reiniciar proceso</span>
                    </button>
                  )}
                  <span className="wizard-progress-percent">{progress}% completo</span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="wizard-progress-track">
                <div className="wizard-progress-fill" style={{ width: `${progress}%` }} />
              </div>

              {/* 6-step horizontal Stepper */}
              <div className="wizard-stepper">
                {stepsList.map((step, idx) => {
                  const isCompleted = isStepCompleted(step.num);
                  const isCurrent = step.num === currentStep;

                  return (
                    <React.Fragment key={step.num}>
                      <button
                        type="button"
                        className={`stepper-node ${isCurrent ? 'current' : ''} ${isCompleted ? 'completed' : ''}`}
                        onClick={() => setCurrentStep(step.num)}
                      >
                        <div className="stepper-circle">
                          {isCompleted ? <Check size={12} strokeWidth={3} /> : step.num}
                        </div>
                        <span className="stepper-label">{step.label}</span>
                      </button>
                      {idx < stepsList.length - 1 && (
                        <div className={`stepper-connector ${isCompleted ? 'completed' : ''}`} />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* LinkedIn Banner (ONLY in Step 1) */}
              {currentStep === 1 && (
                linkedInSynced ? (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    borderRadius: '12px',
                    padding: '12px 18px',
                    marginTop: '16px',
                    gap: '14px',
                    flexWrap: 'wrap',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ position: 'relative', width: '42px', height: '42px', flexShrink: 0 }}>
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={lawyerName}
                            style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #059669' }}
                          />
                        ) : (
                          <div className="summary-avatar-fallback" style={{ width: '42px', height: '42px', fontSize: '15px' }}>
                            {getInitials(lawyerName)}
                          </div>
                        )}
                        <span style={{ position: 'absolute', bottom: '-2px', right: '-2px', background: '#0077b5', color: '#fff', borderRadius: '50%', width: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #fff' }}>
                          <LinkedInOfficialIcon size={10} />
                        </span>
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ fontSize: '14px', color: '#064e3b' }}>{lawyerName}</strong>
                          <span style={{ fontSize: '11px', background: '#dcfce7', color: '#166534', border: '1px solid #86efac', padding: '1px 7px', borderRadius: '10px', fontWeight: 600 }}>
                            ✓ Verificado con LinkedIn
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '3px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '12.5px', color: '#15803d' }}>
                            Identidad y foto vinculadas.
                          </span>

                          {!isEditingInlineLinkedIn ? (
                            profileForm.linkedin_url ? (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <a
                                  href={profileForm.linkedin_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#0077b5', fontWeight: 600, textDecoration: 'none' }}
                                  onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                                  onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                                >
                                  <span>Ver perfil de LinkedIn</span>
                                  <ExternalLink size={12} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlineLinkedInUrl(profileForm.linkedin_url);
                                    setIsEditingInlineLinkedIn(true);
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#64748b',
                                    fontSize: '11px',
                                    cursor: 'pointer',
                                    textDecoration: 'underline',
                                    padding: '0 2px',
                                  }}
                                >
                                  (cambiar)
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setInlineLinkedInUrl('');
                                  setIsEditingInlineLinkedIn(true);
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  fontSize: '11.5px',
                                  color: '#0077b5',
                                  background: '#e0f2fe',
                                  border: '1px solid #bae6fd',
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                <Link2 size={12} />
                                <span>+ Pegar enlace de LinkedIn</span>
                              </button>
                            )
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <input
                                type="url"
                                value={inlineLinkedInUrl}
                                onChange={(e) => setInlineLinkedInUrl(e.target.value)}
                                placeholder="https://www.linkedin.com/in/tu-perfil"
                                style={{
                                  padding: '3px 8px',
                                  fontSize: '12px',
                                  borderRadius: '6px',
                                  border: '1px solid #86efac',
                                  background: '#fff',
                                  width: '230px',
                                  outline: 'none',
                                }}
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const trimmed = inlineLinkedInUrl.trim();
                                  const updatedForm = { ...profileForm, linkedin_url: trimmed };
                                  setProfileForm(updatedForm);
                                  setIsEditingInlineLinkedIn(false);
                                  try {
                                    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
                                      linkedInSynced: true,
                                      lawyerName,
                                      avatarUrl,
                                      currentStep,
                                      profileForm: updatedForm,
                                      workExperience,
                                    }));
                                  } catch {}
                                  if (onSaveProfile) {
                                    try {
                                      await onSaveProfile({
                                        ...updatedForm,
                                        avatar_url: avatarUrl,
                                        role: 'lawyer',
                                      });
                                    } catch {}
                                  }
                                  showToast(trimmed ? 'Enlace de LinkedIn guardado' : 'Enlace eliminado');
                                }}
                                style={{
                                  padding: '3px 9px',
                                  fontSize: '11.5px',
                                  fontWeight: 600,
                                  background: '#166534',
                                  color: '#fff',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                }}
                              >
                                Guardar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setInlineLinkedInUrl(profileForm.linkedin_url || '');
                                  setIsEditingInlineLinkedIn(false);
                                }}
                                style={{
                                  padding: '3px 6px',
                                  fontSize: '11.5px',
                                  background: 'transparent',
                                  color: '#64748b',
                                  border: 'none',
                                  cursor: 'pointer',
                                }}
                              >
                                Cancelar
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="wizard-back-btn"
                      style={{ padding: '7px 12px', fontSize: '12px', borderRadius: '8px', color: '#64748b', borderColor: '#cbd5e1' }}
                      onClick={handleResetOnboarding}
                      title="Reiniciar onboarding para volver a probar desde el Paso 1"
                    >
                      <RotateCcw size={13} />
                      <span>Reiniciar</span>
                    </button>
                  </div>
                ) : (
                  <div className="wizard-linkedin-banner">
                    <div className="linkedin-banner-left">
                      <div className="linkedin-logo-badge">
                        <LinkedInOfficialIcon size={26} />
                      </div>
                      <div className="linkedin-banner-text">
                        <span className="linkedin-eyebrow">VERIFICACIÓN RÁPIDA</span>
                        <h3 className="linkedin-banner-heading">Conecta tu cuenta de LinkedIn</h3>
                        <p className="linkedin-banner-sub">
                          Importa tu fotografía oficial en alta resolución y verifica tu identidad en 1 clic. Tu tarjeta profesional y especialidades se configuran en los siguientes pasos.
                        </p>
                      </div>
                    </div>

                    <div className="linkedin-banner-actions">
                      <button
                        type="button"
                        className="linkedin-connect-btn"
                        onClick={handleLinkedInOAuth}
                        disabled={syncingLinkedIn}
                      >
                        <LinkedInOfficialIcon size={17} />
                        <span>{syncingLinkedIn ? 'Conectando…' : 'Conectar LinkedIn'}</span>
                      </button>
                      <button
                        type="button"
                        className="linkedin-manual-link"
                        onClick={() => setIsLinkedInModalOpen(true)}
                      >
                        ¿Qué datos se importan?
                      </button>
                    </div>
                  </div>
                )
              )}

              {/* INLINE WIZARD STEP BODY - DIRECTLY ON THE PAGE */}
              <div className="wizard-inline-container" id="lawyer-wizard-card" style={{
                marginTop: '12px',
                borderTop: '1px solid #ebdccc',
                paddingTop: '22px',
                display: 'flex',
                flexDirection: 'column',
                gap: '18px',
              }}>
                <div className="wizard-inline-header" style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}>
                  <div>
                    <span className="wizard-step-tag">Paso {currentStep} de 6</span>
                    <h3 style={{
                      fontFamily: 'Georgia, serif',
                      fontSize: '20px',
                      fontWeight: 700,
                      color: '#1e191a',
                      margin: '4px 0 2px',
                    }}>
                      {stepsList[currentStep - 1]?.label}
                    </h3>
                    <p style={{ fontSize: '13px', color: '#6a5e60', margin: 0 }}>
                      {currentStep === 1 && 'Ingresa tus datos personales básicos y confirma tu enlace de contacto.'}
                      {currentStep === 2 && 'Indica tu trayectoria, años de experiencia y formación académica.'}
                      {currentStep === 3 && 'Selecciona las ramas del derecho en las que te especializas.'}
                      {currentStep === 4 && 'Define tus tarifas estimadas y cómo prefieres atender a tus clientes.'}
                      {currentStep === 5 && 'Indica tu número de tarjeta profesional expedida por el Consejo Superior de la Judicatura (CSJ / SIRNA).'}
                      {currentStep === 6 && 'Verifica que todo esté correcto antes de enviar tu perfil a validación.'}
                    </p>
                  </div>
                  <span style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: '12px',
                    background: isStepCompleted(currentStep) ? '#dcfce7' : '#f5eee5',
                    color: isStepCompleted(currentStep) ? '#166534' : '#796c6e',
                    border: isStepCompleted(currentStep) ? '1px solid #86efac' : '1px solid #ebdccc',
                  }}>
                    {isStepCompleted(currentStep) ? '✓ Completado' : 'Pendiente'}
                  </span>
                </div>

                <div className="wizard-inline-form-body" style={{ marginTop: '4px' }}>
                  {currentStep === 1 && (
                    <div className="wizard-form-step">
                      {/* Photo management for lawyers */}
                      <div className="profile-photo-manager" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px', background: '#faf6f0', border: '1px solid #ebdccc', borderRadius: '12px', marginBottom: '18px' }}>
                        <div className="profile-avatar-preview">
                          {avatarUrl ? (
                            <img src={avatarUrl} alt={lawyerName} style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #722f37' }} />
                          ) : (
                            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#722f37', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', fontWeight: 600 }}>
                              {getInitials(lawyerName)}
                            </div>
                          )}
                        </div>
                        <div className="profile-avatar-details" style={{ flex: 1 }}>
                          <div className="profile-avatar-title" style={{ fontSize: '13.5px', fontWeight: 600, color: '#1e191a', marginBottom: '3px' }}>
                            Foto de perfil profesional
                          </div>
                          <p className="profile-avatar-hint" style={{ fontSize: '12px', color: '#6a5e60', margin: '0 0 10px 0', lineHeight: 1.4 }}>
                            Una foto profesional transmite confianza a tus clientes. Te recomendamos subir una fotografía clara y formal.
                          </p>
                          <div className="profile-avatar-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <label
                              className="button small outline profile-upload-label"
                              style={{ cursor: 'pointer', margin: 0, padding: '5px 12px', fontSize: '12px', borderRadius: '7px', border: '1px solid #722f37', color: '#722f37', background: '#fff', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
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
                                    showToast('La foto debe pesar menos de 2 MB.');
                                    return;
                                  }
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    const base64 = reader.result as string;
                                    setAvatarUrl(base64);
                                    setProfileForm((prev) => ({ ...prev, avatar_url: base64 }));
                                    try {
                                      const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
                                      const parsed = raw ? JSON.parse(raw) : {};
                                      parsed.avatarUrl = base64;
                                      if (!parsed.profileForm) parsed.profileForm = {};
                                      parsed.profileForm.avatar_url = base64;
                                      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(parsed));
                                    } catch {}
                                    if (onSaveProfile) {
                                      void onSaveProfile({ ...profileForm, avatar_url: base64, role: 'lawyer' });
                                    }
                                    showToast('Foto de perfil actualizada.');
                                  };
                                  reader.readAsDataURL(file);
                                }}
                              />
                            </label>
                            {avatarUrl ? (
                              <button
                                type="button"
                                className="text-button profile-anon-btn"
                                style={{ background: 'none', border: 'none', color: '#b91c1c', fontSize: '12px', cursor: 'pointer', padding: '4px 6px', textDecoration: 'underline' }}
                                onClick={() => {
                                  setAvatarUrl('');
                                  setProfileForm((prev) => ({ ...prev, avatar_url: '' }));
                                  try {
                                    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
                                    const parsed = raw ? JSON.parse(raw) : {};
                                    parsed.avatarUrl = '';
                                    if (parsed.profileForm) parsed.profileForm.avatar_url = '';
                                    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(parsed));
                                  } catch {}
                                  if (onSaveProfile) {
                                    void onSaveProfile({ ...profileForm, avatar_url: '', role: 'lawyer' });
                                  }
                                  showToast('Foto de perfil eliminada.');
                                }}
                              >
                                Eliminar foto
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="wizard-field">
                        <label>Nombre y Apellidos</label>
                        <input
                          type="text"
                          value={profileForm.name}
                          onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                          placeholder="Ej. Andrés Morales"
                        />
                      </div>
                      <div className="wizard-field">
                        <label>Ciudad de práctica</label>
                        <input
                          type="text"
                          value={profileForm.city}
                          onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                          placeholder="Ej. Bogotá, D.C."
                        />
                      </div>
                      <div className="wizard-field">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <label style={{ margin: 0 }}>Enlace a perfil de LinkedIn</label>
                          {profileForm.linkedin_url && (
                            <a
                              href={profileForm.linkedin_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ fontSize: '12px', color: '#0077b5', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none', fontWeight: 600 }}
                            >
                              <span>Probar enlace</span>
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input
                            type="url"
                            value={profileForm.linkedin_url}
                            onChange={(e) => setProfileForm({ ...profileForm, linkedin_url: e.target.value })}
                            placeholder="https://www.linkedin.com/in/tu-perfil"
                            style={{ flex: 1 }}
                          />
                          {profileForm.linkedin_url && (
                            <a
                              href={profileForm.linkedin_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="wizard-back-btn"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '0 14px', textDecoration: 'none', fontSize: '13px', background: '#f0f9ff', color: '#0369a1', borderColor: '#bae6fd' }}
                            >
                              <ExternalLink size={14} />
                              <span>Abrir</span>
                            </a>
                          )}
                        </div>
                        <small style={{ color: '#64748b', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                          Este enlace redirigido quedará visible en tu perfil para que tus clientes puedan consultar tu trayectoria oficial.
                        </small>
                      </div>
                    </div>
                  )}

                  {currentStep === 2 && (
                    <div className="wizard-form-step">
                      <div className="wizard-field">
                        <label>Años de experiencia profesional</label>
                        <input
                          type="number"
                          min={0}
                          value={profileForm.years_of_experience || ''}
                          onChange={(e) => setProfileForm({ ...profileForm, years_of_experience: Number(e.target.value) })}
                          placeholder="Ej. 8"
                        />
                      </div>
                      <div className="wizard-field">
                        <label>Formación académica (Universidad, postgrados)</label>
                        <input
                          type="text"
                          value={profileForm.education}
                          onChange={(e) => setProfileForm({ ...profileForm, education: e.target.value })}
                          placeholder="Ej. Abogado · Universidad del Rosario"
                        />
                      </div>
                      <div className="wizard-field">
                        <label>Extracto / Trayectoria profesional</label>
                        <textarea
                          rows={6}
                          style={{ minHeight: '140px', lineHeight: '1.5', resize: 'vertical' }}
                          value={profileForm.bio}
                          onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                          placeholder="Describe tu trayectoria y enfoque jurídico..."
                        />
                      </div>

                      {workExperience && workExperience.length > 0 && (
                        <div style={{ marginTop: '16px', background: '#faf8f5', border: '1px solid #ebdccc', borderRadius: '12px', padding: '14px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                            <LinkedInOfficialIcon size={16} />
                            <span style={{ fontSize: '12px', fontWeight: 700, color: '#064e3b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                              Trayectoria profesional importada de LinkedIn ({workExperience.length})
                            </span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {workExperience.map((pos, idx) => (
                              <div key={idx} style={{ background: '#fff', border: '1px solid #ebdcd5', borderRadius: '8px', padding: '9px 12px', fontSize: '12.5px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                  <strong style={{ color: '#1e191a' }}>{pos.title}</strong>
                                  <span style={{ fontSize: '11px', color: '#796c6e', background: '#faf8f5', padding: '1px 6px', borderRadius: '4px' }}>
                                    {pos.start_date} – {pos.end_date || 'Actualidad'}
                                  </span>
                                </div>
                                <div style={{ color: '#68232c', fontWeight: 600, fontSize: '12px', marginTop: '2px' }}>
                                  {pos.company}
                                </div>
                                {pos.description && (
                                  <p style={{ margin: '4px 0 0', color: '#554e4f', fontSize: '11.5px', lineHeight: '1.4' }}>
                                    {pos.description}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {currentStep === 3 && (
                    <div className="wizard-form-step">
                      <label className="wizard-section-label" style={{ fontSize: '13px', fontWeight: 600, color: '#2b2526', display: 'block', marginBottom: '8px' }}>
                        Selecciona tus áreas principales de práctica:
                      </label>
                      <div className="wizard-specialties-chips">
                        {['Derecho Laboral', 'Derecho Comercial', 'Derecho Civil', 'Derecho de Familia', 'Derecho Penal', 'Derecho Administrativo', 'Tutelas y Derechos de Petición'].map(spec => (
                          <button
                            key={spec}
                            type="button"
                            className={`specialty-chip ${profileForm.specialties.includes(spec) ? 'selected' : ''}`}
                            onClick={() => {
                              const exists = profileForm.specialties.includes(spec);
                              setProfileForm({
                                ...profileForm,
                                specialties: exists
                                  ? profileForm.specialties.filter((s: string) => s !== spec)
                                  : [...profileForm.specialties, spec]
                              });
                            }}
                          >
                            {profileForm.specialties.includes(spec) && <Check size={14} />}
                            <span>{spec}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentStep === 4 && (
                    <div className="wizard-form-step">
                      <div className="wizard-field">
                        <label>Rango de honorarios estimado</label>
                        <input
                          type="text"
                          value={profileForm.rate_hourly}
                          onChange={(e) => setProfileForm({ ...profileForm, rate_hourly: e.target.value })}
                          placeholder="Ej. 180.000 COP / hora"
                        />
                      </div>
                      <div className="wizard-field">
                        <label>Modalidad de atención</label>
                        <select
                          value={profileForm.modality}
                          onChange={(e) => setProfileForm({ ...profileForm, modality: e.target.value })}
                        >
                          <option value="">Selecciona modalidad de atención...</option>
                          <option value="Virtual y Presencial">Virtual y Presencial</option>
                          <option value="Solo Virtual">Solo Virtual</option>
                          <option value="Solo Presencial">Solo Presencial</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {currentStep === 5 && (
                    <div className="wizard-form-step">
                      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '12px 14px', borderRadius: '10px', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                        <AlertCircle size={18} style={{ color: '#d97706', flexShrink: 0 }} />
                        <span><strong>Paso legal indispensable:</strong> Tu Tarjeta Profesional valida tu matrícula judicial ante el Consejo Superior de la Judicatura (CSJ / SIRNA) para autorizarte a atender casos.</span>
                      </div>
                      <div className="wizard-field">
                        <label>Número de Tarjeta Profesional (CSJ / SIRNA) *</label>
                        <input
                          type="text"
                          value={profileForm.license}
                          onChange={(e) => setProfileForm({ ...profileForm, license: e.target.value })}
                          placeholder="Ej. 294.180 CSJ"
                          required
                        />
                        <small>Dato obligatorio para litigar. Se verificará ante el Registro Nacional de Abogados (SIRNA).</small>
                      </div>
                      <div className="wizard-file-dropzone">
                        <Upload size={24} style={{ color: '#9ca3af' }} />
                        <span>Adjuntar copia escaneada de Tarjeta Profesional (Opcional)</span>
                      </div>
                    </div>
                  )}

                  {currentStep === 6 && (
                    <div className="wizard-form-step verification-summary">
                      <div className="verification-ready-badge">
                        <ShieldCheck size={36} style={{ color: '#68232c' }} />
                        <h4>¡Todo listo para revisión!</h4>
                        <p>
                          Revisaremos tu tarjeta profesional {profileForm.license ? `(${profileForm.license})` : ''} ante el Registro Nacional de Abogados. Mientras tanto, tu perfil estará habilitado para explorar casos afines.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Inline Step Navigation Controls */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: '1px solid #ebdccc',
                  paddingTop: '18px',
                  marginTop: '10px',
                }}>
                  <div>
                    {currentStep > 1 ? (
                      <button
                        type="button"
                        className="wizard-back-btn"
                        onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
                      >
                        ← Anterior
                      </button>
                    ) : (
                      <span className="wizard-time-note">Paso inicial de tu perfil.</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button
                      type="button"
                      className="wizard-submit-step-btn"
                      onClick={handleSaveStep}
                    >
                      <span>{currentStep === 6 ? 'Finalizar y Enviar' : 'Guardar y Continuar'}</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Bottom Quick Tip: Only shown when LinkedIn is NOT yet connected and user is on Step 1 */}
              {!isLinkedInConnected && currentStep === 1 && (
                <div className="wizard-speed-tip">
                  <span className="speed-tip-bolt">⚡</span>
                  <span className="speed-tip-text">¿Quieres avanzar más rápido?</span>
                  <button
                    type="button"
                    className="speed-tip-link"
                    onClick={handleLinkedInOAuth}
                  >
                    Conecta tu LinkedIn ↗
                  </button>
                </div>
              )}
            </div>

            {/* Right Card: Value Proposition Card */}
            <div className="lawyer-value-prop-card">
              <img
                src="/auth-desk-scene.png?v=4"
                alt="Escritorio legal profesional con códigos de Colombia y computador"
                className="value-card-bg-img"
              />
              <div className="value-card-scrim" aria-hidden="true" />

              <div className="value-card-content">
                <span className="value-card-eyebrow">VENTAJAS DE VERIFICARTE</span>
                <h3 className="value-card-heading">
                  Un perfil verificado <br />
                  genera más oportunidades
                </h3>

                <ul className="value-check-list">
                  <li className="value-check-item">
                    <span className="value-check-badge">
                      <Check size={13} strokeWidth={2.8} />
                    </span>
                    <span>Aparecer en casos relevantes</span>
                  </li>

                  <li className="value-check-item">
                    <span className="value-check-badge">
                      <Check size={13} strokeWidth={2.8} />
                    </span>
                    <span>Recibir invitaciones de clientes</span>
                  </li>

                  <li className="value-check-item">
                    <span className="value-check-badge">
                      <Check size={13} strokeWidth={2.8} />
                    </span>
                    <span>Destacar tu experiencia y áreas de práctica</span>
                  </li>

                  <li className="value-check-item">
                    <span className="value-check-badge">
                      <Check size={13} strokeWidth={2.8} />
                    </span>
                    <span>Generar confianza con tu tarjeta profesional verificada</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* LinkedIn Import Modal */}
      {isLinkedInModalOpen && (
        <div className="lawyer-modal-backdrop" onClick={() => setIsLinkedInModalOpen(false)}>
          <div className="lawyer-modal-content linkedin-modal-box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lawyer-modal-close"
              onClick={() => setIsLinkedInModalOpen(false)}
            >
              <X size={20} />
            </button>

            <div className="linkedin-modal-header">
              <div className="linkedin-header-logo">
                <LinkedInOfficialIcon size={32} />
              </div>
              <h3>Conectar perfil de LinkedIn</h3>
              <p>
                Importa en 1 clic tu foto oficial, nombre completo y correo autenticado.
              </p>
            </div>

            <div className="linkedin-modal-body">
              {/* Information pill showing exactly what is imported */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px', marginBottom: '18px', textAlign: 'left' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#475569', display: 'block', marginBottom: '8px' }}>
                  ¿Qué información verificamos con LinkedIn?
                </span>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#334155', lineHeight: '1.6' }}>
                  <li><strong>Fotografía oficial HD:</strong> tu imagen visible en MatchJurídico.</li>
                  <li><strong>Nombre completo verificado:</strong> tu identidad legal validada.</li>
                  <li><strong>Enlace a tu perfil de LinkedIn:</strong> visible y redirigido en tu cuenta.</li>
                </ul>
              </div>

              {/* Option 1: Official Popup Button */}
              <div className="linkedin-sync-card" style={{ marginBottom: '20px' }}>
                <div className="sync-card-info">
                  <span className="sync-badge">VENTANA EMERGENTE (POPUP)</span>
                  <h4>Vincular con tu cuenta de LinkedIn</h4>
                  <p>Abre una ventana emergente segura para autorizar tu foto y datos sin salir de tu panel.</p>
                </div>
                <button
                  type="button"
                  className="linkedin-sync-btn"
                  onClick={handleLinkedInOAuth}
                  disabled={syncingLinkedIn}
                >
                  <LinkedInOfficialIcon size={18} />
                  <span>{syncingLinkedIn ? 'Abriendo ventana…' : 'Abrir ventana de LinkedIn'}</span>
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '18px 0', color: '#94a3b8', fontSize: '11.5px', fontWeight: 600, letterSpacing: '0.04em' }}>
                <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
                <span>O VINCULA CON TU ENLACE PÚBLICO</span>
                <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
              </div>

              {/* Option 2: Direct Profile URL Import */}
              <div className="linkedin-url-input-block">
                <label style={{ fontWeight: 600, color: '#1e191a', display: 'block', marginBottom: '8px', fontSize: '13.5px' }}>
                  Pega el enlace de tu perfil de LinkedIn:
                </label>
                <div className="linkedin-url-row" style={{ display: 'flex', gap: '10px' }}>
                  <input
                    type="url"
                    placeholder="https://www.linkedin.com/in/tu-perfil-profesional"
                    value={customLinkedInUrl}
                    onChange={(e) => setCustomLinkedInUrl(e.target.value)}
                    className="linkedin-input-text"
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="linkedin-import-url-btn"
                    onClick={() => handleLinkedInSync()}
                    disabled={syncingLinkedIn || !customLinkedInUrl.trim()}
                  >
                    {syncingLinkedIn ? 'Vinculando…' : 'Vincular perfil'}
                  </button>
                </div>
                <small style={{ fontSize: '12px', color: '#796c6e', marginTop: '8px', display: 'block', lineHeight: '1.45' }}>
                  Importaremos tu fotografía, nombre y enlace directo a tu perfil de LinkedIn.
                </small>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LinkedIn Connected Presentation Modal: Clean, concise confirmation with redirect link */}
      {connectedLinkedInPresentation && (
        <div className="lawyer-modal-backdrop" onClick={() => setConnectedLinkedInPresentation(null)}>
          <div
            className="lawyer-modal-content"
            style={{ maxWidth: '440px', padding: 0, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="lawyer-modal-close"
              onClick={() => setConnectedLinkedInPresentation(null)}
              aria-label="Cerrar presentación"
            >
              <X size={20} />
            </button>

            {/* Header */}
            <div style={{ textAlign: 'center', padding: '28px 24px 20px', background: 'linear-gradient(180deg, #f0f7ff 0%, #ffffff 100%)', borderBottom: '1px solid #e0edff' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '52px', height: '52px', borderRadius: '50%', background: '#e0f2fe', color: '#0077b5', marginBottom: '12px', boxShadow: '0 4px 12px rgba(0, 119, 181, 0.15)' }}>
                <LinkedInOfficialIcon size={30} />
              </div>
              <h3 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>
                ¡Conexión con LinkedIn exitosa!
              </h3>
              <p style={{ fontSize: '13px', color: '#475569', margin: 0 }}>
                Tu cuenta ha quedado vinculada y tu perfil público está conectado.
              </p>
            </div>

            {/* Body */}
            <div style={{ padding: '22px 24px 26px' }}>
              {/* Profile Card Preview */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px 16px', marginBottom: '16px' }}>
                <div style={{ position: 'relative', width: '60px', height: '60px', flexShrink: 0 }}>
                  {connectedLinkedInPresentation.avatar_url ? (
                    <img
                      src={connectedLinkedInPresentation.avatar_url}
                      alt={connectedLinkedInPresentation.name}
                      style={{ width: '60px', height: '60px', borderRadius: '50%', objectFit: 'cover', border: '2.5px solid #0077b5' }}
                    />
                  ) : (
                    <div className="lawyer-avatar-circle lawyer-avatar-fallback" style={{ width: '60px', height: '60px', fontSize: '20px' }}>
                      {getInitials(connectedLinkedInPresentation.name)}
                    </div>
                  )}
                  <span style={{ position: 'absolute', bottom: '-2px', right: '-2px', background: '#0077b5', color: '#fff', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #fff' }}>
                    <LinkedInOfficialIcon size={11} />
                  </span>
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '15px', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {connectedLinkedInPresentation.name}
                    </strong>
                    <span style={{ fontSize: '11px', background: '#dcfce7', color: '#166534', border: '1px solid #86efac', padding: '1px 7px', borderRadius: '10px', fontWeight: 600 }}>
                      ✓ Verificado
                    </span>
                  </div>
                  {connectedLinkedInPresentation.email && (
                    <span style={{ fontSize: '12px', color: '#64748b', display: 'block', margin: '2px 0 5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {connectedLinkedInPresentation.email}
                    </span>
                  )}
                  {connectedLinkedInPresentation.linkedin_url && (
                    <a
                      href={connectedLinkedInPresentation.linkedin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12.5px', color: '#0077b5', fontWeight: 600, textDecoration: 'none' }}
                      onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                      onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                    >
                      <span>Ver perfil en LinkedIn</span>
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>

              {/* Synchronized items summary */}
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '12px 14px', marginBottom: '20px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#15803d', display: 'block', marginBottom: '6px' }}>
                  Datos vinculados a tu cuenta:
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', color: '#166534' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckCircle2 size={15} style={{ color: '#059669', flexShrink: 0 }} />
                    <span>Fotografía de perfil oficial en alta resolución</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckCircle2 size={15} style={{ color: '#059669', flexShrink: 0 }} />
                    <span>Nombre completo validado</span>
                  </div>
                  {connectedLinkedInPresentation.linkedin_url ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <CheckCircle2 size={15} style={{ color: '#059669', flexShrink: 0 }} />
                      <span>Enlace directo a tu perfil de LinkedIn</span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Option to paste LinkedIn profile URL right here */}
              <div style={{
                background: '#f8fafc',
                border: '1.5px solid #cbd5e1',
                borderRadius: '12px',
                padding: '13px 15px',
                marginBottom: '18px',
              }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#0f172a',
                  marginBottom: '6px',
                }}>
                  <LinkedInOfficialIcon size={14} />
                  <span>Pega el enlace a tu perfil de LinkedIn (opcional):</span>
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="url"
                    value={modalLinkedInUrl}
                    onChange={(e) => setModalLinkedInUrl(e.target.value)}
                    placeholder="https://www.linkedin.com/in/tu-perfil"
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      fontSize: '13px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      outline: 'none',
                      background: '#ffffff',
                    }}
                  />
                  {modalLinkedInUrl && (
                    <button
                      type="button"
                      onClick={() => setModalLinkedInUrl('')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: 'pointer',
                        padding: '0 4px',
                      }}
                      title="Borrar enlace"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                <p style={{ fontSize: '11.5px', color: '#64748b', margin: '6px 0 0', lineHeight: 1.4 }}>
                  Quedará vinculado directamente para que tus clientes puedan consultar tu trayectoria oficial.
                </p>
              </div>

              {/* Single primary button: Aceptar */}
              <button
                type="button"
                className="wizard-continue-btn"
                style={{ width: '100%', justifyContent: 'center', padding: '12px 20px', fontSize: '14px', borderRadius: '10px' }}
                onClick={handleConfirmLinkedInPresentation}
              >
                <span>Aceptar</span>
                <Check size={16} strokeWidth={2.4} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Reset Onboarding */}
      {showResetConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 12, 10, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '20px',
          }}
          onClick={() => setShowResetConfirm(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              padding: '26px 28px',
              maxWidth: '420px',
              width: '100%',
              boxShadow: '0 20px 45px rgba(0, 0, 0, 0.28)',
              border: '1px solid #ebdccc',
              textAlign: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '50%',
                background: '#fef2f2',
                color: '#b91c1c',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 14px',
              }}
            >
              <RotateCcw size={22} />
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1e191a', margin: '0 0 8px', fontFamily: 'Georgia, serif' }}>
              ¿Reiniciar el proceso?
            </h3>
            <p style={{ fontSize: '13.5px', color: '#6a5e60', lineHeight: '1.5', margin: '0 0 22px' }}>
              ¿Estás seguro de que deseas reiniciar el proceso? Se restablecerán los datos del formulario para que puedas comenzar de nuevo desde el Paso 1.
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  borderRadius: '9px',
                  border: '1px solid #dcd3c8',
                  background: '#ffffff',
                  color: '#493f3c',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowResetConfirm(false);
                  await handleResetOnboarding();
                }}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  borderRadius: '9px',
                  border: 'none',
                  background: '#722f37',
                  color: '#ffffff',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Sí, reiniciar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
