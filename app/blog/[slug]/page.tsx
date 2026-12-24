import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, List, ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/Landing';
import PublicHeaderWrapper from '@/components/PublicHeader';
import { BLOG_ARTICLES, getBlogArticle } from '@/lib/blog';

export function generateStaticParams() {
  return BLOG_ARTICLES.map((art) => ({ slug: art.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticle(slug);
  if (!article) {
    return { title: 'Artículo no encontrado · MatchJurídico' };
  }
  return {
    title: `${article.title} · Blog MatchJurídico`,
    description: article.summary,
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticle(slug);
  if (!article) notFound();

  const related = BLOG_ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 3);
  const tagLabel = article.tag.charAt(0) + article.tag.slice(1).toLowerCase();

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
          <Link href="/" className="button small">
            Mi espacio <ArrowRight size={15} />
          </Link>
        </div>
      </PublicHeaderWrapper>

      <main className="blog-article-main wrap">
        <div className="blog-article-nav-row">
          <Link href="/blog" className="blog-back-link">
            <ArrowLeft size={15} /> Volver al blog jurídico
          </Link>
        </div>

        <div className="blog-article-layout">
          <article className="blog-article-container">
            <header className="blog-article-header">
              <span className="blog-article-tag">{article.tag}</span>
              <h1>{article.title}</h1>
              <p className="blog-article-lead">{article.summary}</p>
              <div className="blog-article-meta">
                <span>
                  <BookOpen size={14} /> {article.author}
                </span>
                <span>·</span>
                <span>{article.readingTime}</span>
                <span>·</span>
                <span>{article.publishedDate}</span>
              </div>
            </header>

            <div
              className="blog-article-cover"
              style={{ backgroundImage: `url(${article.img})` }}
              role="img"
              aria-label={article.title}
            />

            <div className="blog-article-content">
              {article.sections.map((sec, idx) => (
                <section key={sec.heading} id={`sec-${idx + 1}`} className="blog-article-section">
                  <h2>{sec.heading}</h2>
                  <p>{sec.body}</p>
                </section>
              ))}

              <aside id="documentos-recomendados" className="blog-checklist-box">
                <h3>Documentos recomendados para tener a la mano</h3>
                <ul>
                  {article.checklist.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={16} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </aside>

              <div className="blog-article-disclaimer">
                <p>
                  Este artículo es informativo para el marco normativo de Colombia y no
                  reemplaza la asesoría jurídica personalizada sobre tu situación concreta.
                </p>
                <Link href="/" className="button button-burgundy">
                  Consultar mi caso con un abogado →
                </Link>
              </div>
            </div>
          </article>

          <aside className="blog-article-sidebar" aria-label="Navegación y consulta del artículo">
            <div className="blog-sidebar-block blog-toc-block">
              <div className="blog-sidebar-head">
                <List size={15} />
                <span>En este artículo</span>
              </div>
              <nav aria-label="Índice del artículo">
                <ul className="blog-toc-list">
                  {article.sections.map((sec, idx) => (
                    <li key={sec.heading}>
                      <a href={`#sec-${idx + 1}`}>{sec.heading}</a>
                    </li>
                  ))}
                  <li>
                    <a href="#documentos-recomendados">Documentos recomendados</a>
                  </li>
                </ul>
              </nav>
            </div>

            <div className="blog-sidebar-block blog-sidebar-cta">
              <span className="blog-sidebar-eyebrow">Orientación profesional</span>
              <h3>¿Te está pasando algo similar?</h3>
              <p>
                Publica tu caso de forma anónima y conecta con abogados verificados en{' '}
                <strong>{tagLabel}</strong> ante el Consejo Superior de la Judicatura.
              </p>
              <Link href="/" className="button button-burgundy small" style={{ width: '100%' }}>
                Consultar mi caso →
              </Link>
              <Link href="/abogados" className="blog-sidebar-secondary-link">
                Explorar abogados verificados →
              </Link>
              <div className="blog-sidebar-shield">
                <ShieldCheck size={14} />
                <span>Tu identidad permanece oculta hasta que tú autorices el acceso.</span>
              </div>
            </div>

            <div className="blog-sidebar-block">
              <div className="blog-sidebar-head">
                <BookOpen size={15} />
                <span>También te puede interesar</span>
              </div>
              <ul className="blog-sidebar-related-list">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link href={`/blog/${item.slug}`}>
                      <span className="blog-sidebar-rel-tag">{item.tag}</span>
                      <strong>{item.title}</strong>
                      <small>{item.readingTime}</small>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        <section className="blog-related-section" aria-label="Más artículos del blog">
          <div className="section-header-row">
            <h3>Más en el Blog jurídico</h3>
            <Link href="/blog" className="section-link-button">
              Ver todos los artículos →
            </Link>
          </div>
          <div className="blog-related-grid">
            {related.map((item) => (
              <Link key={item.slug} href={`/blog/${item.slug}`} className="blog-index-card compact">
                <div
                  className="blog-index-thumb"
                  style={{ backgroundImage: `url(${item.img})` }}
                >
                  <span className="resource-tag">{item.tag}</span>
                </div>
                <div className="blog-index-body">
                  <h4>{item.title}</h4>
                  <span className="resource-reading-time">
                    {item.author} · {item.readingTime}
                  </span>
                </div>
              </Link>
            ))}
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
