'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ShieldCheck,
  LockKeyhole,
  CheckCircle2,
  FileCheck2,
  Coins,
  Scale,
  Sparkles,
  HelpCircle,
  ChevronDown,
  ArrowUpRight,
  UserCheck,
  Building2,
  Briefcase
} from 'lucide-react';
import { Brand } from '@/components/Landing';
import PublicHeaderWrapper from '@/components/PublicHeader';
import { browserDB } from '@/lib/browser';

export default function ComoFuncionaPage() {
  const [activeTab, setActiveTab] = useState<'cliente' | 'abogado'>('cliente');
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const db = browserDB();
    if (!db) return;
    db.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session))).catch(() => {});
  }, []);

  return (
    <div className="how-it-works-page">
      {/* Header */}
      <PublicHeaderWrapper>
        <div className="public-header wrap">
          <Link href="/" aria-label="MatchJurídico inicio">
            <Brand />
          </Link>
          <nav aria-label="Principal">
            <Link href="/abogados">Explorar Abogados</Link>
            <Link href="/como-funciona" className="active-nav">Cómo funciona</Link>
            <Link href="/para-abogados">Para abogados</Link>
            <a href="/#preguntas">Preguntas</a>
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

      <main>
        {/* Hero Section */}
        <section className="how-hero wrap">
          <div className="how-hero-badge">
            <ShieldCheck size={16} />
            <span>TRANSPARENCIA Y CONTROL EN CADA ETAPA</span>
          </div>

          <h1>
            Claridad y resguardo real <br />
            <em>en cada paso de tu proceso legal.</em>
          </h1>

          <p className="how-hero-subtitle">
            En MatchJurídico publicas tu caso de forma anónima, autorizas solo a los abogados verificados que elijas,
            comparas propuestas por escrito (alcance, exclusiones, plazos y honorarios) y avanzas con chat, documentos
            y videollamadas en un solo lugar.
          </p>

          <div className="how-hero-actions">
            <Link href="/?start=case" className="button">
              Empezar mi caso ahora <ArrowRight size={18} />
            </Link>
            <a href="#flujo-completo" className="quiet-link">
              Ver el flujo paso a paso <span>↓</span>
            </a>
          </div>

          {/* Hero 3D Visual Asset Integration */}
          <div className="how-hero-graphic-card">
            <div className="how-graphic-wrapper">
              <img
                src="/Honorarios/honorarios-base.png"
                alt="Pedestales de piedra y cápsula translúcida"
                className="how-hero-img-base"
              />
              <img
                src="/Honorarios/honorarios-coin.png"
                alt="Moneda dorada flotante"
                className="how-hero-img-coin floating-coin"
              />
            </div>
            <div className="how-hero-metrics">
              <div className="metric-pill">
                <LockKeyhole size={16} />
                <div>
                  <strong>Privacidad por Autorización</strong>
                  <span>Tú decides quién ve tu expediente</span>
                </div>
              </div>

              <div className="metric-pill">
                <FileCheck2 size={16} />
                <div>
                  <strong>Propuestas por Escrito</strong>
                  <span>Alcance, exclusiones y tiempos claros</span>
                </div>
              </div>

              <div className="metric-pill">
                <CheckCircle2 size={16} />
                <div>
                  <strong>100% Transparente</strong>
                  <span>Sin cobros ocultos ni sorpresas</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section: Complete Experience Flow Diagram */}
        <section id="flujo-completo" className="how-flow-section">
          <div className="wrap">
            <div className="how-section-header">
              <span className="eyebrow">EL FLUJO COMPLETO DE LA EXPERIENCIA</span>
              <h2>¿Cómo funciona MatchJurídico paso a paso?</h2>
              <p>Un recorrido simple, privado y transparente de principio a fin.</p>
            </div>

            {/* Interactive Process Diagram */}
            <div className="process-diagram-grid">
              {/* Step 1 */}
              <div className="diagram-card">
                <div className="diagram-step-num">01</div>
                <div className="diagram-icon-box">
                  <Scale size={24} />
                </div>
                <h3>Describe tu caso de forma anónima</h3>
                <p>
                  Cuentas tu situación en lenguaje común y adjuntas soportes opcionales. Solo el resumen objetivo sin datos personales queda visible para abogados verificados.
                </p>
                <div className="diagram-tag">Identidad protegida</div>
              </div>

              <div className="diagram-connector">
                <ArrowRight size={20} />
              </div>

              {/* Step 2 */}
              <div className="diagram-card">
                <div className="diagram-step-num">02</div>
                <div className="diagram-icon-box">
                  <LockKeyhole size={24} />
                </div>
                <h3>Conversa y autoriza acceso</h3>
                <p>
                  Abogados con tarjeta profesional verificada te escriben cómo pueden ayudarte. Puedes chatear o hacer una videollamada corta antes de abrir tu expediente.
                </p>
                <div className="diagram-tag">Control total</div>
              </div>

              <div className="diagram-connector">
                <ArrowRight size={20} />
              </div>

              {/* Step 3 */}
              <div className="diagram-card">
                <div className="diagram-step-num">03</div>
                <div className="diagram-icon-box">
                  <FileCheck2 size={24} />
                </div>
                <h3>Compara propuestas claras</h3>
                <p>
                  Cada propuesta detalla honorarios en COP, alcance exacto, qué no incluye, plazo estimado y forma de pago acordada directamente entre ustedes.
                </p>
                <div className="diagram-tag">Acuerdo por escrito</div>
              </div>

              <div className="diagram-connector">
                <ArrowRight size={20} />
              </div>

              {/* Step 4 */}
              <div className="diagram-card highlight">
                <div className="diagram-step-num">04</div>
                <div className="diagram-icon-box">
                  <Coins size={24} />
                </div>
                <h3>Acompañamiento con trazabilidad</h3>
                <p>
                  Descargas tu Hoja de Acuerdo, sigues cada avance en la bitácora del expediente, revisas PDFs y te comunicas por chat o videollamada hasta el cierre.
                </p>
                <div className="diagram-tag gold">Seguimiento real</div>
              </div>
            </div>

            {/* Visual Workflow Graphic Map */}
            <div className="workflow-visual-map">
              <div className="map-title">
                <Sparkles size={18} opacity={0.8} />
                <span>RESGUARDO DE CONFIANZA Y TRAZABILIDAD</span>
              </div>
              <div className="map-nodes">
                <div className="map-node">
                  <UserCheck size={28} />
                  <strong>Cliente</strong>
                  <small>Controla su expediente</small>
                </div>

                <div className="map-arrow">➔</div>

                <div className="map-node platform-node">
                  <ShieldCheck size={32} />
                  <strong>MatchJurídico</strong>
                  <small>Valida tarjeta profesional y acuerdos</small>
                </div>

                <div className="map-arrow">➔</div>

                <div className="map-node">
                  <Briefcase size={28} />
                  <strong>Abogado</strong>
                  <small>Propone condiciones claras</small>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section: Comparative Model */}
        <section className="how-comparison-section wrap">
          <div className="how-section-header">
            <span className="eyebrow">DIFERENCIA CLAVE</span>
            <h2>Contratación Tradicional vs. Modelo MatchJurídico</h2>
            <p>Compara por qué acordar con trazabilidad reduce la incertidumbre en servicios legales.</p>
          </div>

          <div className="comparison-table-wrapper">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Aspecto del proceso</th>
                  <th className="bad-column">Contratación Tradicional</th>
                  <th className="good-column">Modelo MatchJurídico</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Condiciones iniciales</strong></td>
                  <td className="bad-column">Acuerdos verbales y alcances poco claros</td>
                  <td className="good-column">
                    <CheckCircle2 size={16} /> Propuesta escrita con alcance, exclusiones y plazos
                  </td>
                </tr>
                <tr>
                  <td><strong>Visibilidad de avances</strong></td>
                  <td className="bad-column">Informes esporádicos perdidos en WhatsApp</td>
                  <td className="good-column">
                    <CheckCircle2 size={16} /> Bitácora, documentos y videollamadas en un solo expediente
                  </td>
                </tr>
                <tr>
                  <td><strong>Verificación profesional</strong></td>
                  <td className="bad-column">Sin certeza de habilitación vigente</td>
                  <td className="good-column">
                    <CheckCircle2 size={16} /> Validación de tarjeta profesional vigente
                  </td>
                </tr>
                <tr>
                  <td><strong>Claridad de honorarios</strong></td>
                  <td className="bad-column">Adicionales o costos imprevistos a medio camino</td>
                  <td className="good-column">
                    <CheckCircle2 size={16} /> Montos, forma de pago y hoja de acuerdo desde el inicio
                  </td>
                </tr>
                <tr>
                  <td><strong>Privacidad documental</strong></td>
                  <td className="bad-column">Envío masivo de documentos sin control</td>
                  <td className="good-column">
                    <CheckCircle2 size={16} /> Acceso otorgado y revocable por cada abogado
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section: Dual Perspective (Client vs Lawyer) */}
        <section className="how-tabs-section wrap">
          <div className="how-section-header">
            <span className="eyebrow">BENEFICIOS PARA AMBAS PARTES</span>
            <h2>Un sistema donde todos avanzan con claridad</h2>
          </div>

          <div className="tabs-toggle-header">
            <button
              className={`toggle-btn ${activeTab === 'cliente' ? 'active' : ''}`}
              onClick={() => setActiveTab('cliente')}
            >
              <UserCheck size={18} /> Beneficios para el Cliente
            </button>
            <button
              className={`toggle-btn ${activeTab === 'abogado' ? 'active' : ''}`}
              onClick={() => setActiveTab('abogado')}
            >
              <Briefcase size={18} /> Beneficios para el Abogado
            </button>
          </div>

          {activeTab === 'cliente' ? (
            <div className="tab-content-grid">
              <div className="benefit-card">
                <h4>Comparación transparente</h4>
                <p>Compara propuestas lado a lado con honorarios, tiempos, alcance y exclusiones antes de decidir.</p>
              </div>
              <div className="benefit-card">
                <h4>Control de tu privacidad</h4>
                <p>Conversa por chat o videollamada primero y autoriza tu expediente solo cuando sientas confianza.</p>
              </div>
              <div className="benefit-card">
                <h4>Expediente digital ordenado</h4>
                <p>Documentos, propuestas, hoja de acuerdo y bitácora de hitos centralizados en tu espacio privado.</p>
              </div>
            </div>
          ) : (
            <div className="tab-content-grid">
              <div className="benefit-card">
                <h4>Casos estructurados</h4>
                <p>Evalúa resumen, ciudad, área legal y documentos disponibles antes de invertir tiempo en una propuesta.</p>
              </div>
              <div className="benefit-card">
                <h4>Autonomía en tus honorarios</h4>
                <p>Fijas tus tarifas, plazos, forma de pago y condiciones directamente con cada cliente.</p>
              </div>
              <div className="benefit-card">
                <h4>Reputación verificada</h4>
                <p>Construye un perfil profesional compartible con tarjeta profesional validada y reseñas reales de clientes.</p>
              </div>
            </div>
          )}
        </section>

        {/* Section: FAQ */}
        <section id="preguntas" className="how-faq-section wrap">
          <div className="how-section-header">
            <span className="eyebrow">PREGUNTAS FRECUENTES</span>
            <h2>Respuestas claras sobre el funcionamiento</h2>
          </div>

          <div className="faq-list">
            <details className="faq-item" open>
              <summary>
                <span>¿Cómo se acuerdan y pagan los honorarios?</span>
                <ChevronDown size={18} />
              </summary>
              <p>
                Cada abogado presenta una propuesta formal con monto en COP, alcance, exclusiones, días estimados y forma de pago.
                Al elegirla generas tu Hoja de Acuerdo y el pago se realiza directamente entre cliente y abogado según lo pactado.
              </p>
            </details>

            <details className="faq-item">
              <summary>
                <span>¿Publicar mi caso me obliga a contratar?</span>
                <ChevronDown size={18} />
              </summary>
              <p>
                No. Puedes publicar de forma anónima, conversar por chat o videollamada con los profesionales interesados y decidir libremente si eliges una propuesta.
              </p>
            </details>

            <details className="faq-item">
              <summary>
                <span>¿Qué costo tiene usar MatchJurídico para clientes?</span>
                <ChevronDown size={18} />
              </summary>
              <p>
                Publicar tu caso, recibir solicitudes de abogados verificados, comparar propuestas y usar el chat con videollamadas no tiene costo de suscripción para clientes.
              </p>
            </details>

            <details className="faq-item">
              <summary>
                <span>¿Cómo se verifica a los abogados?</span>
                <ChevronDown size={18} />
              </summary>
              <p>
                Validamos la información profesional y el número de tarjeta profesional ante el Consejo Superior de la Judicatura (CSJ - SIRNA) antes de habilitarlos para enviar propuestas.
              </p>
            </details>
          </div>
        </section>

        {/* Final CTA Banner */}
        <section className="how-final-cta wrap">
          <div className="final-cta-card">
            <ShieldCheck size={36} className="cta-shield-icon" />
            <h2>¿Listo para resolver tu caso con total tranquilidad?</h2>
            <p>Publica tu asunto de forma anónima o explora a los abogados verificados de la plataforma.</p>
            <div className="final-cta-buttons">
              <Link href="/?start=case" className="button">
                Publicar o Consultar Caso <ArrowRight size={18} />
              </Link>
              <Link href="/abogados" className="button outline">
                Explorar Abogados
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="wrap">
        <Brand />
        <span>© {new Date().getFullYear()} MatchJurídico — Plataforma Legal Verificada en Colombia.</span>
        <div>
          <Link href="/">Inicio</Link>
          <Link href="/abogados">Abogados</Link>
          <Link href="/como-funciona">Cómo funciona</Link>
        </div>
      </footer>
    </div>
  );
}
