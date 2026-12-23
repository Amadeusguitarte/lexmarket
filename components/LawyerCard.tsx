'use client';
import { ChevronRight, ShieldCheck, Star, Video } from 'lucide-react';
import { formatCategory } from '@/lib/shared';

export interface LawyerData {
  id: string;
  name: string;
  city: string;
  bio?: string;
  specialties?: string[];
  verification: string;
  avatar_url?: string;
  years_of_experience?: number;
  education?: string;
  languages?: string[];
  virtual_available?: boolean;
  in_person_available?: boolean;
  rating?: number;
  review_count?: number;
  featured?: boolean;
  featured_review?: string;
}

export default function LawyerCard({
  lawyer,
  onViewProfile,
  onInvite,
}: {
  lawyer: LawyerData;
  onViewProfile: (id: string) => void;
  onInvite: (lawyer: LawyerData) => void;
}) {
  const formattedSpecs = Array.isArray(lawyer.specialties) && lawyer.specialties.length > 0
    ? lawyer.specialties.map((s) => formatCategory(s))
    : ['Derecho General'];
  const primarySpecialty = formattedSpecs[0];
  const visibleSpecs = formattedSpecs.slice(0, 3);
  const extraSpecsCount = Math.max(0, formattedSpecs.length - 3);

  const count = lawyer.review_count ?? 0;
  const rating = typeof lawyer.rating === 'number' && count > 0 ? lawyer.rating : null;
  const exp =
    typeof lawyer.years_of_experience === 'number' && lawyer.years_of_experience > 0
      ? lawyer.years_of_experience
      : null;
  const excerpt =
    lawyer.featured_review ||
    lawyer.bio ||
    'Profesional verificado ante el Consejo Superior de la Judicatura para asesoría y representación jurídica.';
  const modality =
    lawyer.virtual_available === false
      ? 'Presencial'
      : lawyer.in_person_available === false
      ? 'Virtual'
      : 'Virtual y presencial';

  return (
    <article className="lawyer-card" aria-label={`Perfil de ${lawyer.name}`}>
      <div
        className="lawyer-card-head"
        role="button"
        tabIndex={0}
        onClick={() => onViewProfile(lawyer.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onViewProfile(lawyer.id);
          }
        }}
      >
        <div className="lawyer-avatar-wrapper">
          {lawyer.avatar_url ? (
            <img
              src={lawyer.avatar_url}
              alt={`Foto de ${lawyer.name}`}
              className="lawyer-avatar-img"
            />
          ) : (
            <div className="lawyer-avatar-fallback">
              {lawyer.name
                .split(' ')
                .filter(Boolean)
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
          )}
          {lawyer.verification === 'verified' && (
            <span
              className="lawyer-avatar-verified-dot"
              title="Abogado verificado ante el Consejo Superior de la Judicatura"
              aria-label="Abogado verificado"
            >
              <ShieldCheck size={12} strokeWidth={2.4} />
            </span>
          )}
        </div>

        <div className="lawyer-head-text">
          <div className="lawyer-name-row">
            <h3 className="lawyer-name">{lawyer.name}</h3>
          </div>
          <p className="lawyer-specialty">{primarySpecialty}</p>
          <p className="lawyer-city">{lawyer.city || 'Colombia'}</p>
        </div>

        <button
          type="button"
          className="lawyer-profile-chevron"
          aria-label={`Ver perfil de ${lawyer.name}`}
          title="Ver perfil"
          onClick={(e) => {
            e.stopPropagation();
            onViewProfile(lawyer.id);
          }}
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="lawyer-meta-strip">
        {lawyer.verification === 'verified' && (
          <span className="lawyer-meta-verified">
            <ShieldCheck size={14} />
            <span>Verificado</span>
          </span>
        )}
        {rating !== null && (
          <span className="lawyer-meta-rating">
            <Star size={13} className="star-icon" />
            <b>{rating.toFixed(1)}</b>
            <span>({count})</span>
          </span>
        )}
        {exp ? <span className="lawyer-meta-item">{exp} años exp.</span> : null}
        <span className="lawyer-meta-item">
          <Video size={13} />
          <span>{modality}</span>
        </span>
      </div>

      <div className="lawyer-skill-chips">
        {visibleSpecs.map((spec) => (
          <span key={spec} className="lawyer-skill-chip">
            {spec}
          </span>
        ))}
        {extraSpecsCount > 0 && (
          <span className="lawyer-skill-chip is-more">+{extraSpecsCount}</span>
        )}
      </div>

      <p className="lawyer-excerpt">{excerpt}</p>

      <div className="lawyer-actions">
        <button
          type="button"
          className="lawyer-btn outline lawyer-btn-profile"
          onClick={() => onViewProfile(lawyer.id)}
        >
          Ver perfil
        </button>
        <button
          type="button"
          className="lawyer-btn primary"
          onClick={() => onInvite(lawyer)}
        >
          Invitar a mi caso
        </button>
      </div>
    </article>
  );
}
