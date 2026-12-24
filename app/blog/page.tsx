'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/Landing';
import PublicHeaderWrapper from '@/components/PublicHeader';
import { BLOG_ARTICLES } from '@/lib/blog';
import { browserDB } from '@/lib/browser';

const ALL_TAGS = ['TODOS', ...Array.from(new Set(BLOG_ARTICLES.map((a) => a.tag)))];

export default function BlogIndexPage() {
  const [activeTag, setActiveTag] = useState('TODOS');
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const db = browserDB();
    if (!db) return;
    db.auth
      .getSession()
      .then(({ data }) => setSignedIn(Boolean(data.session)))
      .catch(() => {});
  }, []);

  const filtered =
    activeTag === 'TODOS'
      ? BLOG_ARTICLES
      : BLOG_ARTICLES.filter((a) => a.tag === activeTag);

  return (
    <div className="blog-page-shell">
      <PublicHeaderWrapper>
        <div className="public-header wrap">
          <Link href="/" aria-label="MatchJurídico inicio">
            <Brand />
          </Link>
          <nav aria-label="Principal">
            <Link href="/abogados">Explorar Abogados</Link>
            <Link href="/como-funciona">Cómo funciona</Link>
            <Link href="/blog" className="active-nav">
              Blog
            </Link>
            <Link href="/para-abogados">Para abogados</Link>
          </nav>
          {signedIn ? (
            <Link href="/" className="button small">
              Mi espacio <ArrowRight size={15} />
            </Link>
          ) : (
            <div className="public-header-actions">
              <Link href="/?auth=login" className="public-login-link">
                Iniciar sesión
              </Link>
              <Link href="/?auth=signup" className="button small public-register-btn">
                Registrarse
              </Link>
            </div>
          )}
        </div>
      </PublicHeaderWrapper>

      <main className="blog-main wrap">
        <header className="blog-index-hero">
          <span className="mj-rubro">Blog jurídico</span>
          <h1>Artículos y análisis legales para Colombia</h1>
          <p>
            Guías claras escritas por especialistas para entender tus derechos, preparar
            documentos y tomar decisiones informadas antes de iniciar un proceso.
          </p>

          <div className="blog-tag-filters" role="tablist" aria-label="Filtrar por tema">
            {ALL_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                role="tab"
                aria-selected={activeTag === tag}
                className={`blog-filter-pill ${activeTag === tag ? 'is-active' : ''}`}
                onClick={() => setActiveTag(tag)}
              >
                {tag === 'TODOS' ? 'Todos los artículos' : tag.charAt(0) + tag.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </header>

        <section className="blog-index-grid" aria-label="Listado de artículos">
          {filtered.map((art) => (
            <Link key={art.slug} href={`/blog/${art.slug}`} className="blog-index-card">
              <div
                className="blog-index-thumb"
                style={{ backgroundImage: `url(${art.img})` }}
              >
                <span className="resource-tag">{art.tag}</span>
              </div>
              <div className="blog-index-body">
                <h2>{art.title}</h2>
                <p>{art.summary}</p>
                <div className="blog-index-meta">
                  <span>
                    <BookOpen size={13} /> {art.author} · {art.readingTime}
                  </span>
                  <span className="blog-read-more">
                    Leer artículo <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </section>

        <section className="blog-cta-band">
          <div>
            <h3>¿Tienes un caso concreto que necesita revisión profesional?</h3>
            <p>
              Publica tu situación de forma anónima y conecta con abogados con tarjeta
              profesional verificada ante el Consejo Superior de la Judicatura.
            </p>
          </div>
          <div className="blog-cta-actions">
            <Link href={signedIn ? '/' : '/?auth=signup'} className="button button-burgundy">
              {signedIn ? 'Ir a mi espacio →' : 'Publicar mi caso →'}
            </Link>
            <Link href="/abogados" className="button outline">
              Explorar abogados
            </Link>
          </div>
        </section>
      </main>

      <footer className="blog-public-footer wrap">
        <span>
          <ShieldCheck size={14} /> MatchJurídico · Abogados verificados ante el Consejo Superior de la Judicatura
        </span>
        <div>
          <Link href="/como-funciona">Cómo funciona</Link>
          <Link href="/abogados">Abogados</Link>
          <Link href="/privacidad">Privacidad</Link>
        </div>
      </footer>
    </div>
  );
}
