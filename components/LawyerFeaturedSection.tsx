'use client';
import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import LawyerCard, { type LawyerData } from './LawyerCard';

let featuredCache: LawyerData[] | null = null;

export default function LawyerFeaturedSection({
  onViewProfile,
  onInvite,
}: {
  onViewProfile: (id: string) => void;
  onInvite: (lawyer: LawyerData) => void;
}) {
  const [lawyers, setLawyers] = useState<LawyerData[]>(() => {
    if (featuredCache) return featuredCache;
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem('lexmarket.featured_lawyers.v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });
  const [loading, setLoading] = useState(() => !featuredCache && lawyers.length === 0);

  useEffect(() => {
    let active = true;
    fetch('/api/professionals?featured=true&real_only=true')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const items = Array.isArray(data?.items) ? data.items.slice(0, 4) : [];
        featuredCache = items;
        setLawyers(items);
        setLoading(false);
        try {
          sessionStorage.setItem('lexmarket.featured_lawyers.v1', JSON.stringify(items));
        } catch {}
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loading && lawyers.length === 0) return null;

  return (
    <section className="featured-lawyers-section" aria-label="Abogados destacados">
      <div className="wrap">
        <div className="featured-lawyers-heading">
          <h2>Abogados destacados</h2>
          <p>Explora abogados verificados, compara experiencia y conoce la opinión de otros clientes.</p>
        </div>

        {loading && lawyers.length === 0 ? (
          <div className="lawyer-grid count-2" aria-busy="true">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="lawyer-card"
                style={{ minHeight: '210px', opacity: 0.55 }}
                aria-hidden="true"
              />
            ))}
          </div>
        ) : (
          <div
            className={`lawyer-grid ${
              lawyers.length === 1 ? 'count-1' : lawyers.length === 2 ? 'count-2' : ''
            }`}
          >
            {lawyers.slice(0, 4).map((lawyer) => (
              <LawyerCard
                key={lawyer.id}
                lawyer={lawyer}
                onViewProfile={onViewProfile}
                onInvite={onInvite}
              />
            ))}
          </div>
        )}

        <div className="featured-lawyers-footer">
          <a href="/abogados" className="see-all-lawyers-link">
            Ver todos los abogados <ArrowUpRight size={17} />
          </a>
        </div>
      </div>
    </section>
  );
}
