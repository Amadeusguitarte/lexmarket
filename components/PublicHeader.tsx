'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';

interface PublicHeaderWrapperProps {
  children: React.ReactNode;
  className?: string;
  onLogin?: () => void;
  onRegister?: () => void;
}

const MOBILE_LINKS = [
  { href: '/abogados', label: 'Explorar abogados' },
  { href: '/como-funciona', label: 'Cómo funciona' },
  { href: '/para-abogados', label: 'Para abogados' },
  { href: '/#preguntas', label: 'Preguntas frecuentes' },
  { href: '/privacidad', label: 'Privacidad y protección' },
];

export function PublicHeaderWrapper({
  children,
  className = '',
  onLogin,
  onRegister,
}: PublicHeaderWrapperProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 860) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  return (
    <>
      <div className="public-header-spacer" aria-hidden="true" />
      <header className={`public-header-wrapper ${className} ${menuOpen ? 'is-menu-open' : ''}`}>
        <div className="public-header-row">
          {children}
          <button
            type="button"
            className="public-mobile-toggle"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {menuOpen && (
          <>
            <div
              className="public-mobile-backdrop"
              aria-hidden="true"
              onClick={() => setMenuOpen(false)}
            />
            <nav className="public-mobile-drawer" aria-label="Menú móvil">
              <div className="public-mobile-links">
                {MOBILE_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="public-mobile-link"
                    onClick={() => setMenuOpen(false)}
                  >
                    <span>{item.label}</span>
                    <ArrowRight size={15} />
                  </a>
                ))}
              </div>
              <div className="public-mobile-auth-actions">
                {onRegister ? (
                  <button
                    type="button"
                    className="public-mobile-cta"
                    onClick={() => {
                      setMenuOpen(false);
                      onRegister();
                    }}
                  >
                    <span>Registrarse</span>
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <a
                    href="/?auth=signup"
                    className="public-mobile-cta"
                    onClick={() => setMenuOpen(false)}
                  >
                    <span>Registrarse</span>
                    <ArrowRight size={16} />
                  </a>
                )}
                {onLogin ? (
                  <button
                    type="button"
                    className="public-mobile-login"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogin();
                    }}
                  >
                    Iniciar sesión
                  </button>
                ) : (
                  <a
                    href="/?auth=login"
                    className="public-mobile-login"
                    onClick={() => setMenuOpen(false)}
                  >
                    Iniciar sesión
                  </a>
                )}
              </div>
            </nav>
          </>
        )}
      </header>
    </>
  );
}

export default PublicHeaderWrapper;

