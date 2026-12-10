'use client';
import { useState, useEffect } from 'react';
import { Search, Filter, ShieldCheck, ArrowLeft } from 'lucide-react';
import LawyerCard, { type LawyerData } from './LawyerCard';
import { SEED_FEATURED_LAWYERS } from '@/lib/lawyers';
import { lawyerCategories } from '@/lib/shared';

const directoryCache: Record<string, LawyerData[]> = {};

export default function LawyerDirectory({
  onViewProfile,
  onInvite,
  embedded = false,
  initialSearch = '',
  initialCategory = '',
}: {
  onViewProfile: (id: string) => void;
  onInvite: (lawyer: LawyerData) => void;
  embedded?: boolean;
  initialSearch?: string;
  initialCategory?: string;
}) {
  const cacheKey = embedded ? 'real' : 'all';
  const cachedList = directoryCache[cacheKey];
  const [lawyers, setLawyers] = useState<LawyerData[]>(
    cachedList || (embedded ? [] : SEED_FEATURED_LAWYERS)
  );
  const [loading, setLoading] = useState(!cachedList);
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(() => {
    if (!initialCategory) return '';
    const matched = lawyerCategories.find(
      c => c.toLowerCase() === initialCategory.toLowerCase() || c.toLowerCase().includes(initialCategory.toLowerCase().replace(/^derecho\s+/i, ''))
    );
    return matched || '';
  });
  const [city, setCity] = useState('');
  const [experience, setExperience] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [virtualOnly, setVirtualOnly] = useState(false);
  const [inPersonOnly, setInPersonOnly] = useState(false);
  const [sortBy, setSortBy] = useState('recommended');

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    if (initialCategory) {
      const matched = lawyerCategories.find(
        c => c.toLowerCase() === initialCategory.toLowerCase() || c.toLowerCase().includes(initialCategory.toLowerCase().replace(/^derecho\s+/i, ''))
      );
      if (matched) setCategory(matched);
      else setSearch(prev => prev || initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (!embedded && typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const qSearch = sp.get('search');
      const qCategory = sp.get('category');
      const qCity = sp.get('city');
      if (qSearch) setSearch(qSearch);
      if (qCategory) {
        const matched = lawyerCategories.find(
          c => c.toLowerCase() === qCategory.toLowerCase() || c.toLowerCase().includes(qCategory.toLowerCase().replace(/^derecho\s+/i, ''))
        );
        setCategory(matched || '');
        if (!matched) setSearch(prev => prev || qCategory);
      }
      if (qCity) setCity(qCity);
    }
    let active = true;
    const key = embedded ? 'real' : 'all';
    if (!directoryCache[key]) setLoading(true);
    fetch(embedded ? '/api/professionals?real_only=true' : '/api/professionals')
      .then(res => res.json())
      .then(data => {
        if (active) {
          if (Array.isArray(data.items)) {
            directoryCache[key] = data.items;
            setLawyers(data.items);
          }
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [embedded]);

  // Filtering & Sorting logic
  let filtered = lawyers.filter(l => {
    if (search) {
      const q = search.toLowerCase();
      const text = [l.name, l.city, l.bio, ...(l.specialties || [])].join(' ').toLowerCase();
      if (!text.includes(q)) return false;
    }

    if (category) {
      const catLower = category.toLowerCase();
      const matchesSpecialty = l.specialties?.some(s => s.toLowerCase().includes(catLower.replace('derecho ', '')));
      if (!matchesSpecialty) return false;
    }

    if (city && !l.city.toLowerCase().includes(city.toLowerCase())) {
      return false;
    }

    if (virtualOnly && l.virtual_available === false) return false;
    if (inPersonOnly && l.in_person_available === false) return false;

    if (experience) {
      const exp = l.years_of_experience || 0;
      if (experience === '1-5' && (exp < 1 || exp > 5)) return false;
      if (experience === '5-10' && (exp < 5 || exp > 10)) return false;
      if (experience === '10+' && exp < 10) return false;
    }

    if (ratingFilter) {
      const r = l.rating || 5;
      if (ratingFilter === '4.5' && r < 4.5) return false;
      if (ratingFilter === '4.8' && r < 4.8) return false;
    }

    return true;
  });

  // Sorting
  filtered = [...filtered].sort((a, b) => {
    if (sortBy === 'rating') {
      return (b.rating || 0) - (a.rating || 0);
    }
    if (sortBy === 'reviews') {
      return (b.review_count || 0) - (a.review_count || 0);
    }
    if (sortBy === 'experience') {
      return (b.years_of_experience || 0) - (a.years_of_experience || 0);
    }
    // Default 'recommended': featured first, then rating
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return (b.rating || 0) - (a.rating || 0);
  });

  return (
    <div className={`directory-container ${embedded ? 'is-embedded' : ''}`}>
      {embedded ? (
        <header className="directory-embedded-header">
          <div className="directory-embedded-title-row">
            <div>
              <span className="overline">DIRECTORIO DE ABOGADOS VERIFICADOS</span>
              <h1>Abogados verificados</h1>
              <p>Explora especialistas con tarjeta profesional validada e invítalos directamente a revisar tu caso.</p>
            </div>
            <div className="client-compact-search" style={{ width: 'min(380px, 100%)' }}>
              <Search size={16} />
              <input
                type="text"
                placeholder="Buscar por nombre, área o ciudad…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-label="Busca por especialidad, nombre o ciudad"
              />
            </div>
          </div>
          <div className="directory-quick-chips" role="group" aria-label="Áreas frecuentes">
            <button
              type="button"
              className={`directory-quick-chip ${!category ? 'active' : ''}`}
              onClick={() => setCategory('')}
            >
              Todas las áreas
            </button>
            {lawyerCategories.slice(0, 6).map(c => (
              <button
                key={c}
                type="button"
                className={`directory-quick-chip ${category === c ? 'active' : ''}`}
                onClick={() => setCategory(category === c ? '' : c)}
              >
                {c}
              </button>
            ))}
          </div>
        </header>
      ) : (
        <header className="directory-header">
          <div className="wrap">
            <a href="/" className="back-link">
              <ArrowLeft size={16} /> Volver al inicio
            </a>
            <h1>Encuentra el abogado adecuado para tu caso</h1>
            <p>Compara experiencia, especialidad, ubicación y opiniones verificadas de clientes.</p>

            <div className="directory-search-bar">
              <Search size={20} className="search-icon" />
              <input
                type="text"
                placeholder="Busca por especialidad, nombre o ciudad..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-label="Busca por especialidad, nombre o ciudad"
              />
            </div>
          </div>
        </header>
      )}

      <main className={embedded ? 'directory-main' : 'wrap directory-main'} style={embedded ? { paddingTop: 8 } : undefined}>
        <div className="directory-filters-bar">
          <div className="filter-group">
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              aria-label="Área del derecho"
            >
              <option value="">Todas las áreas del derecho</option>
              {lawyerCategories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={city}
              onChange={e => setCity(e.target.value)}
              aria-label="Ciudad"
            >
              <option value="">Todas las ciudades</option>
              <option value="Bogotá">Bogotá</option>
              <option value="Medellín">Medellín</option>
              <option value="Cali">Cali</option>
              <option value="Barranquilla">Barranquilla</option>
              <option value="Bucaramanga">Bucaramanga</option>
              <option value="Cartagena">Cartagena</option>
            </select>

            <select
              value={experience}
              onChange={e => setExperience(e.target.value)}
              aria-label="Experiencia"
            >
              <option value="">Cualquier experiencia</option>
              <option value="1-5">1 - 5 años de experiencia</option>
              <option value="5-10">5 - 10 años de experiencia</option>
              <option value="10+">Más de 10 años</option>
            </select>

            <select
              value={ratingFilter}
              onChange={e => setRatingFilter(e.target.value)}
              aria-label="Calificación"
            >
              <option value="">Todas las calificaciones</option>
              <option value="4.5">4.5+ ★</option>
              <option value="4.8">4.8+ ★</option>
            </select>
          </div>

          <div className="filter-options">
            <label className="filter-checkbox">
              <input
                type="checkbox"
                checked={virtualOnly}
                onChange={e => setVirtualOnly(e.target.checked)}
              />
              <span>Atención virtual</span>
            </label>
            <label className="filter-checkbox">
              <input
                type="checkbox"
                checked={inPersonOnly}
                onChange={e => setInPersonOnly(e.target.checked)}
              />
              <span>Atención presencial</span>
            </label>

            <div className="sort-group">
              <span>Ordenar por:</span>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value)}
                aria-label="Ordenar resultados"
              >
                <option value="recommended">Recomendados</option>
                <option value="rating">Mejor calificados</option>
                <option value="reviews">Más reseñas</option>
                <option value="experience">Mayor experiencia</option>
              </select>
            </div>
          </div>
        </div>

        <div className="directory-results-count">
          <span>
            {loading
              ? 'Buscando abogados verificados…'
              : `Mostrando ${filtered.length} ${filtered.length === 1 ? 'abogado verificado' : 'abogados verificados'}`}
          </span>
        </div>

        {loading ? (
          <div className="directory-skeleton" aria-label="Cargando abogados">
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </div>
        ) : filtered.length > 0 ? (
          <div className={`lawyer-grid ${filtered.length === 1 ? 'count-1' : filtered.length === 2 ? 'count-2' : ''}`}>
            {filtered.map(lawyer => (
              <LawyerCard
                key={lawyer.id}
                lawyer={lawyer}
                onViewProfile={onViewProfile}
                onInvite={onInvite}
              />
            ))}
          </div>
        ) : (
          <div className="directory-assurance-grid">
            <div className="trust-side-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', color: '#6b2d3e' }}>
                <ShieldCheck size={24} />
                <strong style={{ fontSize: '15px', color: '#241e1f' }}>
                  {search || category || city || experience || ratingFilter || virtualOnly || inPersonOnly
                    ? 'No encontramos perfiles con esos filtros exactos'
                    : 'Abogados verificados ante el Consejo Superior de la Judicatura'}
                </strong>
              </div>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#6e6362', lineHeight: 1.65 }}>
                {search || category || city || experience || ratingFilter || virtualOnly || inPersonOnly
                  ? 'Prueba limpiar alguno de los filtros o buscar por otra especialidad o ciudad para ver los profesionales habilitados.'
                  : 'Cada abogado en MatchJurídico pasa por validación de tarjeta profesional ante el Consejo Superior de la Judicatura. Publica tu caso de forma anónima y los especialistas habilitados en tu área podrán revisarlo y enviarte propuestas por escrito.'}
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
                {(search || category || city || experience || ratingFilter || virtualOnly || inPersonOnly) && (
                  <button
                    type="button"
                    className="button outline small"
                    onClick={() => {
                      setSearch('');
                      setCategory('');
                      setCity('');
                      setExperience('');
                      setRatingFilter('');
                      setVirtualOnly(false);
                      setInPersonOnly(false);
                    }}
                  >
                    Restablecer filtros
                  </button>
                )}
              </div>
            </div>

            <div className="trust-side-card warm">
              <h3>Cobertura jurídica en Colombia</h3>
              <p>Atención virtual en todo el país y presencial en las principales ciudades.</p>
              <div className="directory-quick-chips">
                {lawyerCategories.slice(0, 6).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="directory-quick-chip"
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
