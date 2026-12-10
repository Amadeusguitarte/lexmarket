'use client';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Globe,
  GraduationCap,
  MapPin,
  Send,
  ShieldCheck,
  Star,
  UserCheck,
} from 'lucide-react';
import { type LawyerData } from './LawyerCard';
import { formatCategory } from '@/lib/shared';

export interface ReviewItem {
  rating: number;
  comment: string;
  created_at: string;
  author_name?: string;
  is_verified?: boolean;
}

const profileCache: Record<string, { profile: LawyerData & { is_demo?: boolean }; reviews: ReviewItem[] }> = {};

export default function LawyerProfileView({
  id,
  onInvite,
  onMessage,
  onBack,
}: {
  id: string;
  onInvite: (lawyer: LawyerData) => void;
  onMessage?: (lawyer: LawyerData) => void;
  onBack?: () => void;
}) {
  const cached = profileCache[id];
  const [lawyer, setLawyer] = useState<(LawyerData & { is_demo?: boolean }) | null>(cached?.profile || null);
  const [reviews, setReviews] = useState<ReviewItem[]>(cached?.reviews || []);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let active = true;
    const hit = profileCache[id];
    if (hit) {
      setLawyer(hit.profile);
      setReviews(hit.reviews);
      setLoading(false);
    } else {
      setLoading(true);
    }
    fetch(`/api/professionals/${id}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('not found'))))
      .then((data) => {
        if (active) {
          const nextProfile = data.profile || null;
          const nextReviews = Array.isArray(data.reviews) ? data.reviews : [];
          if (nextProfile) {
            profileCache[id] = { profile: nextProfile, reviews: nextReviews };
            setLawyer(nextProfile);
          }
          setReviews(nextReviews);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading && !lawyer) {
    return (
      <div className={`lawyer-profile-page ${onBack ? 'is-embedded' : ''}`}>
        <div className="wrap">
          {onBack && (
            <button
              type="button"
              className="back-link"
              style={{ marginBottom: 20, display: 'inline-flex', background: 'none', border: 0, cursor: 'pointer' }}
              onClick={onBack}
            >
              <ArrowLeft size={16} /> Volver al directorio de abogados
            </button>
          )}
          <div className="case-detail-skeleton" aria-label="Cargando perfil profesional">
            <div className="case-detail-skeleton-hero" />
            <div className="case-detail-skeleton-grid">
              <div className="case-detail-skeleton-main" />
              <div className="case-detail-skeleton-aside" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!lawyer) {
    return (
      <div className="wrap profile-container" style={{ padding: '60px 0', textAlign: 'center' }}>
        <h2>Perfil de abogado no disponible</h2>
        {onBack ? (
          <button type="button" className="button outline" style={{ marginTop: 20 }} onClick={onBack}>
            Volver al directorio
          </button>
        ) : (
          <a href="/abogados" className="button outline" style={{ marginTop: 20 }}>
            Volver al directorio
          </a>
        )}
      </div>
    );
  }

  const current = lawyer;
  const hasRealRating = typeof current.rating === 'number' && reviews.length > 0;
  const specialties =
    Array.isArray(current.specialties) && current.specialties.length > 0
      ? current.specialties
      : [];
  const languages =
    Array.isArray(current.languages) && current.languages.length > 0
      ? current.languages
      : ['Español'];

  return (
    <div className={`lawyer-profile-page ${onBack ? 'is-embedded' : ''}`}>
      <div className="wrap">
        {onBack ? (
          <button
            type="button"
            className="back-link"
            style={{ marginBottom: 24, display: 'inline-flex', background: 'none', border: 0, cursor: 'pointer' }}
            onClick={onBack}
          >
            <ArrowLeft size={16} /> Volver al directorio de abogados
          </button>
        ) : (
          <a href="/abogados" className="back-link" style={{ marginBottom: 24, display: 'inline-flex' }}>
            <ArrowLeft size={16} /> Volver al directorio de abogados
          </a>
        )}

        <div className="profile-hero-card">
          <div className="profile-hero-left">
            <div className="profile-avatar-wrapper">
              {current.avatar_url ? (
                <img src={current.avatar_url} alt={current.name} className="profile-avatar-img" />
              ) : (
                <div className="profile-avatar-fallback">
                  {(current.name || 'A')
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
              )}
            </div>

            <div className="profile-hero-meta">
              {current.verification === 'verified' && (
                <span
                  className="verified-badge"
                  title="Tarjeta profesional validada ante el Consejo Superior de la Judicatura"
                >
                  <ShieldCheck size={15} /> {current.is_demo ? 'Perfil ilustrativo' : 'Abogado verificado'}
                </span>
              )}
              <h1>{current.name}</h1>
              <div className="profile-subline">
                <span className="city-tag">
                  <MapPin size={14} /> {current.city || 'Colombia'}
                </span>
                {typeof current.years_of_experience === 'number' && current.years_of_experience > 0 && (
                  <>
                    <span className="dot-sep">•</span>
                    <span className="exp-tag">{current.years_of_experience} años de experiencia</span>
                  </>
                )}
              </div>

              {specialties.length > 0 && (
                <div className="profile-specialties-list">
                  {specialties.map((s) => (
                    <span key={s} className="specialty-pill">
                      {formatCategory(s)}
                    </span>
                  ))}
                </div>
              )}

              <div className="profile-rating-banner">
                <Star size={18} className="star-icon" />
                {hasRealRating ? (
                  <>
                    <b>{current.rating!.toFixed(1)}</b>
                    <span>
                      ({reviews.length} {reviews.length === 1 ? 'reseña verificada' : 'reseñas verificadas'})
                    </span>
                  </>
                ) : (
                  <span>Aún sin reseñas · Tarjeta profesional validada</span>
                )}
              </div>
            </div>
          </div>

          <div className="profile-hero-actions">
            {!current.is_demo && (
              <>
                <button
                  type="button"
                  className="button primary-cta"
                  onClick={() => onInvite(current)}
                >
                  Invitar a revisar mi caso <Send size={17} />
                </button>
                <small style={{ fontSize: '11.5px', color: '#7a6e6d', textAlign: 'center', maxWidth: '240px', lineHeight: 1.45 }}>
                  Tu expediente sigue privado hasta que tú autorices el acceso.
                </small>
              </>
            )}
          </div>
        </div>

        <div className="profile-grid-layout">
          <main className="profile-main-content">
            <section className="profile-section-card">
              <h2>Perfil Profesional</h2>
              <p className="profile-bio-text">
                {current.bio?.trim() ||
                  'Profesional del derecho con habilitación verificada ante el Consejo Superior de la Judicatura en Colombia.'}
              </p>
            </section>

            {specialties.length > 0 && (
              <section className="profile-section-card">
                <h2>Especialidades y Áreas de Práctica</h2>
                <div className="practice-areas-grid">
                  {specialties.map((s) => (
                    <div key={s} className="practice-area-item">
                      <CheckCircle2 size={18} className="check-icon" />
                      <div>
                        <strong>{formatCategory(s)}</strong>
                        <p>Asesoría jurídica, revisión documental y acompañamiento procesal.</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="profile-section-card">
              <div className="section-head-flex">
                <h2>Opiniones de Clientes</h2>
                {hasRealRating && (
                  <div className="rating-summary-pill">
                    <Star size={15} className="star-icon" />
                    <b>{current.rating!.toFixed(1)}</b> / 5.0 ({reviews.length})
                  </div>
                )}
              </div>

              {reviews.length > 0 ? (
                <div className="reviews-list">
                  {reviews.map((r, idx) => (
                    <div key={idx} className="review-card">
                      <div className="review-card-head">
                        <div className="stars-row">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              size={14}
                              className={i < r.rating ? 'star-filled' : 'star-empty'}
                            />
                          ))}
                          <span className="rating-num">{r.rating}.0</span>
                        </div>
                        <span className="verified-review-tag">
                          <CheckCircle2 size={12} /> Reseña verificada
                        </span>
                      </div>
                      <p className="review-text">“{r.comment}”</p>
                      <div className="review-author">
                        <span>{r.author_name || 'Cliente de MatchJurídico'}</span>
                        <small>
                          · {new Date(r.created_at).toLocaleDateString('es-CO', { year: 'numeric', month: 'short' })}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: '#6a5e60', fontSize: '14px', lineHeight: 1.6, margin: 0 }}>
                  Este profesional aún no tiene reseñas publicadas en MatchJurídico. Las opiniones verificadas se habilitan cuando un cliente finaliza un acompañamiento.
                </p>
              )}
            </section>
          </main>

          <aside className="profile-sidebar-cards">
            {current.education?.trim() && (
              <div className="profile-sidebar-card">
                <h3>
                  <GraduationCap size={18} /> Formación Académica
                </h3>
                <p>{current.education}</p>
              </div>
            )}

            <div className="profile-sidebar-card">
              <h3>
                <Globe size={18} /> Idiomas
              </h3>
              <div className="tags-flex">
                {languages.map((lang: string) => (
                  <span key={lang} className="lang-tag">
                    {lang}
                  </span>
                ))}
              </div>
            </div>

            <div className="profile-sidebar-card">
              <h3>
                <UserCheck size={18} /> Modalidad de Atención
              </h3>
              <ul className="availability-list">
                {current.virtual_available !== false && (
                  <li>
                    <CheckCircle2 size={15} className="check-icon" />
                    <span>Atención Virtual (Videollamada / Chat)</span>
                  </li>
                )}
                {current.in_person_available !== false && (
                  <li>
                    <CheckCircle2 size={15} className="check-icon" />
                    <span>Atención Presencial{current.city ? ` en ${current.city}` : ''}</span>
                  </li>
                )}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
