'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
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
        const saved = sessionStorage.getItem('lexmarket.featured_lawyers.v2');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });
  const [loading, setLoading] = useState(() => !featuredCache && lawyers.length === 0);
  const trackRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);

  const syncArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/professionals?real_only=true')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const items = Array.isArray(data?.items) ? data.items.slice(0, 9) : [];
        featuredCache = items;
        setLawyers(items);
        setLoading(false);
        try {
          sessionStorage.setItem('lexmarket.featured_lawyers.v2', JSON.stringify(items));
        } catch {}
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    syncArrows();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener('scroll', syncArrows, { passive: true });
    window.addEventListener('resize', syncArrows);
    return () => {
      el.removeEventListener('scroll', syncArrows);
      window.removeEventListener('resize', syncArrows);
    };
  }, [lawyers.length, loading, syncArrows]);

  const scrollStep = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('.lawyer-card');
    const step = firstCard ? (firstCard.offsetWidth + 20) * 3 : Math.max(600, el.clientWidth);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  if (!loading && lawyers.length === 0) return null;

  const visible = lawyers.slice(0, 9);

  return (
    <section className="featured-lawyers-section" aria-label="Abogados destacados">
      <div className="wrap">
        <div className="featured-lawyers-heading">
          <h2>Abogados destacados</h2>
          <p>Explora abogados verificados, compara experiencia y conoce la opinión de otros clientes.</p>
        </div>

        {loading && visible.length === 0 ? (
          <div className="lawyer-grid" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="lawyer-card"
                style={{ minHeight: '220px', opacity: 0.55 }}
                aria-hidden="true"
              />
            ))}
          </div>
        ) : (
          <div className="featured-carousel-shell">
            <div className="featured-carousel-nav-row">
              <button
                type="button"
                className="lawyers-carousel-arrow"
                aria-label="Abogados anteriores"
                disabled={!canLeft}
                onClick={() => scrollStep(-1)}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                type="button"
                className="lawyers-carousel-arrow"
                aria-label="Siguientes abogados"
                disabled={!canRight}
                onClick={() => scrollStep(1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>

            <div className="featured-carousel-track" ref={trackRef}>
              {visible.map((lawyer) => (
                <LawyerCard
                  key={lawyer.id}
                  lawyer={lawyer}
                  onViewProfile={onViewProfile}
                  onInvite={onInvite}
                />
              ))}

              <a href="/abogados" className="lawyers-carousel-see-all featured-see-all-card">
                <span className="see-all-icon">
                  <ArrowRight size={20} />
                </span>
                <strong>Ver todos los abogados</strong>
                <span>Explora el directorio completo por especialidad y ciudad</span>
              </a>
            </div>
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
