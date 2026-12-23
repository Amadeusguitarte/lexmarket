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
  Briefcase,
  FolderKanban,
  FolderOpen,
  Check,
  X,
  FileText,
  BadgeCheck,
  Zap,
  Users,
  MapPin,
  Wifi,
  TrendingUp,
  Landmark,
  Search,
  Award,
  ChevronRight,
  SlidersHorizontal,
  Wallet
} from 'lucide-react';
import { Brand } from '@/components/Landing';
import PublicHeaderWrapper from '@/components/PublicHeader';
import { browserDB } from '@/lib/browser';

export default function ParaAbogadosPage() {
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const db = browserDB();
    if (!db) return;
    db.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session))).catch(() => {});
  }, []);

  const toggleFaq = (index: number) => {
    setActiveFaq(activeFaq === index ? null : index);
  };

  return (
    <div className="lawyer-landing-page">
      {/* Header */}
      <PublicHeaderWrapper>
        <div className="public-header wrap">
          <Link href="/" aria-label="MatchJurídico inicio">
            <Brand />
          </Link>
          <nav aria-label="Principal">
            <Link href="/abogados">Explorar Abogados</Link>
            <Link href="/como-funciona">Cómo funciona</Link>
            <Link href="/para-abogados" className="active-nav">Para abogados</Link>
            <a href="/#preguntas">Preguntas</a>
          </nav>
          {signedIn ? (
            <Link href="/" className="button small">
              Mi espacio <ArrowRight size={15} />
            </Link>
          ) : (
            <div className="public-header-actions">
              <Link href="/?auth=login&role=lawyer" className="public-login-link">
                Iniciar sesión
              </Link>
              <Link href="/?auth=signup&role=lawyer" className="button small public-register-btn">
                Registrarse
              </Link>
            </div>
          )}
        </div>
      </PublicHeaderWrapper>

      <main>
        {/* Hero Section */}
        <section className="lawyer-hero wrap">
          <div className="lawyer-hero-badge">
            <Scale size={15} />
            <span>RED DE ABOGADOS VERIFICADOS EN COLOMBIA</span>
          </div>

          <h1>
            Casos reales, clientes calificados <br />
            <em>y acuerdos claros desde el inicio.</em>
          </h1>

          <p className="lawyer-hero-subtitle">
            MatchJurídico conecta tu experiencia con personas y empresas que ya han estructurado su caso y reunido sus soportes. Evalúa cada oportunidad antes de participar, conversa por chat o videollamada y conserva el control total sobre tus honorarios y condiciones.
          </p>

          <div className="lawyer-hero-actions">
            <Link href={signedIn ? '/' : '/?auth=signup&role=lawyer'} className="button">
              {signedIn ? 'Ir a mi panel profesional' : 'Crear perfil profesional'} <ArrowRight size={18} />
            </Link>
            <a href="#como-funciona-abogado" className="quiet-link">
              Conoce el flujo de trabajo <span>↓</span>
            </a>
          </div>

          {/* Trust Guarantees Strip */}
          <div className="lawyer-hero-trust-strip">
            <div className="trust-pill">
              <BadgeCheck size={16} className="trust-icon" />
              <span>Tarjeta Profesional verificada (CSJ - SIRNA)</span>
            </div>
            <div className="trust-pill">
              <Coins size={16} className="trust-icon" />
              <span>Propuestas y acuerdos por escrito en COP</span>
            </div>
            <div className="trust-pill">
              <LockKeyhole size={16} className="trust-icon" />
              <span>Chat, documentos PDF y videollamadas integradas</span>
            </div>
          </div>
        </section>

        {/* Por qué trabajar con MatchJurídico - Microsección de 4 pilares conceptuales */}
        <section className="lawyer-benefits-section wrap">
          <div className="section-head text-center benefits-head">
            <span className="overline">POR QUÉ TRABAJAR CON MATCHJURÍDICO</span>
          </div>

          <div className="lawyer-benefits-grid">
            {/* Card 01 - Expedientes Listos */}
            <div className="lawyer-benefit-card">
              <div className="benefit-visual-stage stage-1">
                <div className="dossier-graphic-wrapper">
                  <div className="dossier-back-folder">
                    <span className="folder-tab-snippet">Ex...</span>
                  </div>
                  <div className="dossier-front-file">
                    <div className="dossier-file-header">Expediente</div>
                    <ul className="dossier-check-list">
                      <li><Check size={11} className="ico-chk" /> Hechos</li>
                      <li><Check size={11} className="ico-chk" /> Pretensiones</li>
                      <li><Check size={11} className="ico-chk" /> Soportes</li>
                    </ul>
                  </div>
                </div>
              </div>

              <span className="benefit-badge">EXPEDIENTES LISTOS</span>
              <h3 className="benefit-title">Evalúa antes de decidir</h3>
              <p className="benefit-desc">Hechos, pretensiones y soportes organizados antes de que participes.</p>

              <div className="benefit-card-footer">
                <div className="benefit-number-circle" aria-hidden="true">01</div>
              </div>
            </div>

            {/* Card 02 - Fondos Respaldados */}
            <div className="lawyer-benefit-card">
              <div className="benefit-visual-stage stage-2">
                <div className="escrow-graphic-wrapper">
                  <div className="escrow-node">
                    <div className="escrow-circle active-done">
                      <Check size={13} strokeWidth={2.6} />
                    </div>
                    <span className="escrow-node-label">Depósito<br />del cliente</span>
                  </div>
                  <div className="escrow-connector" />
                  <div className="escrow-node">
                    <div className="escrow-circle soft-card">
                      <FileText size={13} />
                    </div>
                    <span className="escrow-node-label">Trabajo<br />por etapas</span>
                  </div>
                  <div className="escrow-connector" />
                  <div className="escrow-node">
                    <div className="escrow-circle soft-card">
                      <LockKeyhole size={13} />
                    </div>
                    <span className="escrow-node-label">Liberación<br />de fondos</span>
                  </div>
                </div>
              </div>

              <span className="benefit-badge">ACUERDOS FORMALES</span>
              <h3 className="benefit-title">Empieza con reglas claras</h3>
              <p className="benefit-desc">Cada propuesta deja alcance, exclusiones, plazos y forma de pago documentados antes de iniciar.</p>

              <div className="benefit-card-footer">
                <div className="benefit-number-circle" aria-hidden="true">02</div>
              </div>
            </div>

            {/* Card 03 - Libertad Profesional */}
            <div className="lawyer-benefit-card">
              <div className="benefit-visual-stage stage-3">
                <div className="controls-widget-card">
                  <div className="ctrl-row">
                    <span className="ctrl-title">Honorarios</span>
                    <div className="ctrl-track">
                      <div className="ctrl-fill" style={{ width: '68%' }} />
                      <div className="ctrl-thumb" style={{ left: '68%' }} />
                    </div>
                    <span className="ctrl-icon-tag">$</span>
                  </div>
                  <div className="ctrl-row">
                    <span className="ctrl-title">Condiciones</span>
                    <div className="ctrl-track">
                      <div className="ctrl-fill" style={{ width: '52%' }} />
                      <div className="ctrl-thumb" style={{ left: '52%' }} />
                    </div>
                    <span className="ctrl-icon-tag">≡</span>
                  </div>
                  <div className="ctrl-row">
                    <span className="ctrl-title">Casos a aceptar</span>
                    <div className="ctrl-switch-active">
                      <div className="ctrl-switch-knob" />
                    </div>
                  </div>
                </div>
              </div>

              <span className="benefit-badge">LIBERTAD PROFESIONAL</span>
              <h3 className="benefit-title">Tú defines tus condiciones</h3>
              <p className="benefit-desc">Establece tus honorarios, condiciones y qué casos aceptar.</p>

              <div className="benefit-card-footer">
                <div className="benefit-number-circle" aria-hidden="true">03</div>
              </div>
            </div>

            {/* Card 04 - Oportunidades Relevantes */}
            <div className="lawyer-benefit-card">
              <div className="benefit-visual-stage stage-4">
                <div className="tags-floating-wrapper">
                  <div className="tags-row row-1">
                    <div className="tag-chip chip-solid">
                      <Briefcase size={12} />
                      <span>Laboral</span>
                    </div>
                    <div className="tag-chip chip-glass">
                      <FileText size={12} />
                      <span>Civil</span>
                    </div>
                  </div>
                  <div className="tags-row row-2">
                    <div className="tag-chip chip-glass-wide">
                      <TrendingUp size={12} />
                      <span>Comercial</span>
                    </div>
                  </div>
                  <div className="tags-row row-3">
                    <div className="tag-chip chip-micro">
                      <MapPin size={11} />
                      <span>Bogotá</span>
                    </div>
                    <div className="tag-chip chip-micro">
                      <Wifi size={11} />
                      <span>Remoto</span>
                    </div>
                  </div>
                </div>
              </div>

              <span className="benefit-badge">OPORTUNIDADES RELEVANTES</span>
              <h3 className="benefit-title">Encuentra casos relevantes</h3>
              <p className="benefit-desc">Recibe invitaciones y descubre casos compatibles con tus áreas de práctica jurídica.</p>

              <div className="benefit-card-footer">
                <div className="benefit-number-circle" aria-hidden="true">04</div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Pillars Section - Editorial Split Layout */}
        <section className="lawyer-pillars-editorial wrap">
          <div className="pillars-editorial-grid">
            {/* Left Column: Heading + Dossier Illustration */}
            <div className="pillars-editorial-left">
              <div className="pillars-badge">
                <span className="badge-dots" aria-hidden="true">:::</span>
                <span>DISEÑADO PARA TU DESPACHO</span>
              </div>

              <h2 className="pillars-editorial-title">
                Una forma más digna <br />
                y eficiente de <br />
                <em>ejercer el derecho.</em>
              </h2>

              <p className="pillars-editorial-subtitle">
                Eliminamos la fricción administrativa y el desgaste de la cobranza para que te concentres exclusivamente en tu técnica jurídica.
              </p>

              {/* Dossier / Expediente Structured Legal Stage - Pure Code with Organic Floating Movement */}
              <div className="pillars-dossier-visual" aria-label="Expediente estructurado y gestión legal con fondos en custodia">
                <div className="pillars-dossier-stage">
                  {/* Organic ambient wave background backdrop */}
                  <div className="dossier-ambient-wave wave-back" />
                  <div className="dossier-ambient-wave wave-front" />

                  {/* Orbital trajectory arc with pulsing dot */}
                  <svg className="dossier-orbit-svg" viewBox="0 0 420 360" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path d="M 335 38 C 395 95 405 210 325 285" stroke="#dac4b2" strokeWidth="1.2" strokeDasharray="3 3.5" />
                    <circle cx="335" cy="38" r="4.5" fill="#661e27" className="orbit-dot-point" />
                    <circle cx="335" cy="38" r="8.5" stroke="#ecdccf" strokeWidth="1" />
                  </svg>

                  {/* Layer 1: Back dusty-mauve card */}
                  <div className="dossier-layer layer-back-mauve" aria-hidden="true" />

                  {/* Layer 2: Warm tan folder flap behind */}
                  <div className="dossier-layer layer-mid-flap" aria-hidden="true" />

                  {/* Layer 3: Left Folder with 5 tabs */}
                  <div className="dossier-layer layer-tabs-folder">
                    <div className="folder-tabs-list">
                      <div className="folder-tab-pill">
                        <FileText size={12} className="tab-pill-icon" strokeWidth={1.9} />
                        <span>Demandas</span>
                      </div>
                      <div className="folder-tab-pill">
                        <FileText size={12} className="tab-pill-icon" strokeWidth={1.9} />
                        <span>Recursos</span>
                      </div>
                      <div className="folder-tab-pill">
                        <FileText size={12} className="tab-pill-icon" strokeWidth={1.9} />
                        <span>Memoriales</span>
                      </div>
                      <div className="folder-tab-pill">
                        <Landmark size={12} className="tab-pill-icon" strokeWidth={1.9} />
                        <span>Audiencias</span>
                      </div>
                      <div className="folder-tab-pill">
                        <ShieldCheck size={12} className="tab-pill-icon" strokeWidth={1.9} />
                        <span>Evidencias</span>
                      </div>
                    </div>
                  </div>

                  {/* Layer 4: Front White "Expediente" Card */}
                  <div className="dossier-layer layer-front-expediente">
                    <h4 className="expediente-card-title">Expediente</h4>
                    <div className="expediente-check-list">
                      <div className="expediente-check-item">
                        <span className="expediente-check-dot">
                          <Check size={9.5} strokeWidth={2.8} />
                        </span>
                        <span>Antecedentes</span>
                      </div>
                      <div className="expediente-check-item">
                        <span className="expediente-check-dot">
                          <Check size={9.5} strokeWidth={2.8} />
                        </span>
                        <span>Pretensiones</span>
                      </div>
                      <div className="expediente-check-item">
                        <span className="expediente-check-dot">
                          <Check size={9.5} strokeWidth={2.8} />
                        </span>
                        <span>Soportes</span>
                      </div>
                      <div className="expediente-check-item">
                        <span className="expediente-check-dot">
                          <Check size={9.5} strokeWidth={2.8} />
                        </span>
                        <span>Estado procesal</span>
                      </div>
                    </div>

                    <div className="expediente-skeleton-bars" aria-hidden="true">
                      <div className="skel-line line-long" />
                      <div className="skel-line line-short" />
                    </div>
                  </div>

                  {/* Layer 5: Official Burgundy Scales Seal Button */}
                  <div className="dossier-seal-badge" aria-hidden="true">
                    <Scale size={23} strokeWidth={1.8} className="seal-scale-icon" />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: 4 Feature Items Stacked */}
            <div className="pillars-editorial-right">
              {/* Item 1 */}
              <div className="pillar-feature-item">
                <div className="pillar-feature-icon">
                  <FolderOpen size={22} strokeWidth={1.8} />
                </div>
                <div className="pillar-feature-content">
                  <h3>Expedientes organizados y filtrados</h3>
                  <p>
                    No más mensajes dispersos por WhatsApp ni reuniones exploratorias sin datos. Recibes un resumen claro preparado con nuestro intake asistido: antecedentes, objetivos del cliente y archivos ordenados.
                  </p>
                  <ul className="pillar-feature-checklist">
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Resumen ejecutivo previo a postularte</li>
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Clasificación por rama del derecho y cuantía</li>
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Acceso controlado a piezas procesales</li>
                  </ul>
                </div>
              </div>

              {/* Item 2 */}
              <div className="pillar-feature-item">
                <div className="pillar-feature-icon">
                  <Coins size={22} strokeWidth={1.8} />
                </div>
                <div className="pillar-feature-content">
                  <h3>Propuestas estructuradas y hoja de acuerdo</h3>
                  <p>
                    Presenta tus honorarios con total claridad: alcance, exclusiones, plazos y esquema de pago. Cuando el cliente acepta, ambos cuentan con una Hoja de Acuerdo clara y trazable en el expediente.
                  </p>
                  <ul className="pillar-feature-checklist">
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Alcance y exclusiones documentados desde el inicio</li>
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Chat, vista previa de PDF y videollamada en el mismo canal</li>
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Bitácora transparente de cada avance del caso</li>
                  </ul>
                </div>
              </div>

              {/* Item 3 */}
              <div className="pillar-feature-item">
                <div className="pillar-feature-icon">
                  <Scale size={22} strokeWidth={1.8} />
                </div>
                <div className="pillar-feature-content">
                  <h3>Autonomía total de honorarios</h3>
                  <p>
                    Tú eres el profesional a cargo. Tú fijas tus honorarios (tarifa fija, por hito procesal o mixta con cuota litis) según la complejidad, tiempo estimado y valor estratégico del asunto.
                  </p>
                  <ul className="pillar-feature-checklist">
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Propuestas a la medida de cada caso</li>
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Libertad para aceptar o rechazar solicitudes</li>
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Cumplimiento de tarifas del Colegio de Abogados</li>
                  </ul>
                </div>
              </div>

              {/* Item 4 */}
              <div className="pillar-feature-item">
                <div className="pillar-feature-icon">
                  <LockKeyhole size={22} strokeWidth={1.8} />
                </div>
                <div className="pillar-feature-content">
                  <h3>Canal seguro y formalidad legal</h3>
                  <p>
                    Espacio de trabajo seguro con mensajería privada, control de versiones de documentos y trazabilidad completa de cada actuación. Formaliza poderes y contratos de prestación de servicios con respaldo digital.
                  </p>
                  <ul className="pillar-feature-checklist">
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Cifrado y secreto profesional amparado</li>
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Bitácora cronológica inalterable</li>
                    <li><Check size={13} className="pillar-chk" strokeWidth={2.4} /> Entrega y revocatoria de poderes auditada</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works for Lawyers - Editorial Split with Interactive Cascade Mockups */}
        <section id="como-funciona-abogado" className="lawyer-workflow-editorial wrap">
          {/* Centered Editorial Section Header */}
          <div className="section-head text-center workflow-editorial-head">
            <div className="workflow-badge">
              <FileText size={12} className="workflow-badge-icon" />
              <span>UN FLUJO CLARO Y SEGURO</span>
            </div>
            <h2 className="workflow-editorial-title">
              De la postulación a la liquidación <br />
              <em>en 3 pasos.</em>
            </h2>
            <p className="workflow-editorial-subtitle">
              Un flujo intuitivo diseñado para integrarse a la rutina de tu práctica profesional individual o de firma.
            </p>
          </div>

          {/* 2-Column Split: Left Timeline Nodes | Right Floating Cascading UI Mockups */}
          <div className="workflow-editorial-grid">
            {/* Left Column: Vertical Timeline connected with continuous rail */}
            <div className="workflow-timeline-column">
              <div className="workflow-timeline-rail" aria-hidden="true" />

              {/* Step 01 */}
              <div className="workflow-step-row">
                <div className="workflow-step-bullet-group">
                  <div className="workflow-step-circle">01</div>
                  <div className="workflow-step-icon-box">
                    <FolderOpen size={18} strokeWidth={1.8} />
                  </div>
                </div>
                <div className="workflow-step-content">
                  <span className="workflow-step-tag">FILTRADO Y EVALUACIÓN</span>
                  <h3 className="workflow-step-heading">Explora casos afines a tu especialidad</h3>
                  <p className="workflow-step-text">
                    Revisa casos calificados en Bogotá, Medellín, Cali, Barranquilla y todo el territorio nacional. Lee el resumen público aprobado y, si el asunto coincide con tu experiencia, solicita acceso al expediente reservado.
                  </p>
                  <div className="workflow-step-chips">
                    <span className="wf-chip">Civil y Comercial</span>
                    <span className="wf-chip">Laboral y Seguridad Social</span>
                    <span className="wf-chip">Familia</span>
                    <span className="wf-chip">Administrativo</span>
                    <span className="wf-chip">Penal</span>
                  </div>
                </div>
              </div>

              {/* Step 02 */}
              <div className="workflow-step-row">
                <div className="workflow-step-bullet-group">
                  <div className="workflow-step-circle">02</div>
                  <div className="workflow-step-icon-box">
                    <FileText size={18} strokeWidth={1.8} />
                  </div>
                </div>
                <div className="workflow-step-content">
                  <span className="workflow-step-tag">PROPUESTA E HITOS</span>
                  <h3 className="workflow-step-heading">Plantea tu estrategia y define tus etapas</h3>
                  <p className="workflow-step-text">
                    Presenta una propuesta clara: explica tu enfoque jurídico, los documentos requeridos y desglosa el trabajo en hitos verificables (ej. concepto previo, radicación de demanda, contestación). El cliente aprueba y deposita los fondos del primer hito en custodia.
                  </p>
                  <div className="workflow-step-chips">
                    <span className="wf-chip">Honorarios por etapas</span>
                    <span className="wf-chip">Poder especial integrado</span>
                    <span className="wf-chip">Fondos asegurados</span>
                  </div>
                </div>
              </div>

              {/* Step 03 */}
              <div className="workflow-step-row">
                <div className="workflow-step-bullet-group">
                  <div className="workflow-step-circle">03</div>
                  <div className="workflow-step-icon-box">
                    <Wallet size={18} strokeWidth={1.8} />
                  </div>
                </div>
                <div className="workflow-step-content">
                  <span className="workflow-step-tag">EJECUCIÓN Y COBRO</span>
                  <h3 className="workflow-step-heading">Sube evidencias de avance y recibe tus honorarios</h3>
                  <p className="workflow-step-text">
                    Carga el radicado del juzgado, memorial presentado o entregable acordado en el espacio compartido. El cliente valida el cumplimiento del hito y la plataforma transfiere automáticamente los honorarios custodiados a tu cuenta bancaria.
                  </p>
                  <div className="workflow-step-chips">
                    <span className="wf-chip">Transferencia bancaria directa</span>
                    <span className="wf-chip">Trazabilidad para tu cliente</span>
                    <span className="wf-chip">Constancia de entrega</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Cascading UI Mockup Cards with Organic Floating Motion */}
            <div className="workflow-cascade-stage" aria-label="Visualización interactiva del flujo operativo">
              {/* Soft ambient background glow */}
              <div className="workflow-ambient-glow" aria-hidden="true" />

              {/* Connecting Flow Arrows SVG */}
              <svg className="workflow-arrows-svg" viewBox="0 0 540 620" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <defs>
                  <marker id="wfArrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M 0 0 L 6 3 L 0 6 z" fill="#661e27" />
                  </marker>
                </defs>
                {/* Arrow 1: curving into Card 2 */}
                <path d="M 45 190 C 2 245 14 290 48 296" stroke="#702735" strokeWidth="1.3" strokeDasharray="3.5 3" markerEnd="url(#wfArrow)" />
                {/* Arrow 2: curving into Card 3 */}
                <path d="M 56 415 C 8 475 22 525 66 532" stroke="#702735" strokeWidth="1.3" strokeDasharray="3.5 3" markerEnd="url(#wfArrow)" />
              </svg>

              {/* Card 1: Explorador de Casos */}
              <div className="wf-card wf-card-explorer">
                <div className="wf-card-explorer-bg" aria-hidden="true" />
                <div className="wf-card-explorer-inner">
                  {/* Search Bar */}
                  <div className="wf-search-bar">
                    <Search size={15} className="wf-search-icon" />
                    <span className="wf-search-placeholder">Buscar casos por área del derecho...</span>
                    <SlidersHorizontal size={15} className="wf-filter-icon" />
                  </div>

                  {/* Case Item 1 */}
                  <div className="wf-case-row">
                    <div className="wf-case-icon-box">
                      <FolderOpen size={16} />
                    </div>
                    <div className="wf-case-bars">
                      <div className="wf-bar bar-dark w-70" />
                      <div className="wf-bar bar-light w-45" />
                    </div>
                    <ChevronRight size={16} className="wf-chevron" />
                  </div>

                  {/* Case Item 2 (Active Pinkish) */}
                  <div className="wf-case-row wf-case-row-active">
                    <div className="wf-case-icon-box active-icon">
                      <FileText size={16} />
                    </div>
                    <div className="wf-case-bars">
                      <div className="wf-bar bar-active w-80" />
                      <div className="wf-bar bar-active-light w-55" />
                    </div>
                    <ChevronRight size={16} className="wf-chevron" />
                  </div>
                </div>
              </div>

              {/* Card 2: Propuesta por hitos */}
              <div className="wf-card wf-card-milestones">
                <h4 className="wf-milestones-title">Propuesta por hitos</h4>
                <div className="wf-milestones-list">
                  {/* Milestone 1 - Checked */}
                  <div className="wf-milestone-item">
                    <div className="wf-milestone-check checked">
                      <Check size={11} strokeWidth={2.8} />
                    </div>
                    <span className="wf-milestone-label">Concepto previo</span>
                    <div className="wf-milestone-skeleton">
                      <div className="wf-bar bar-line w-60" />
                      <div className="wf-pill-dot" />
                    </div>
                  </div>

                  {/* Milestone 2 - Checked */}
                  <div className="wf-milestone-item">
                    <div className="wf-milestone-check checked">
                      <Check size={11} strokeWidth={2.8} />
                    </div>
                    <span className="wf-milestone-label">Radicación de demanda</span>
                    <div className="wf-milestone-skeleton">
                      <div className="wf-bar bar-line w-60" />
                      <div className="wf-pill-dot" />
                    </div>
                  </div>

                  {/* Milestone 3 - Pending */}
                  <div className="wf-milestone-item">
                    <div className="wf-milestone-check pending" />
                    <span className="wf-milestone-label text-muted">Contestación</span>
                    <div className="wf-milestone-skeleton">
                      <div className="wf-bar bar-line-light w-60" />
                      <div className="wf-pill-dot dot-light" />
                    </div>
                  </div>

                  {/* Milestone 4 - Pending */}
                  <div className="wf-milestone-item">
                    <div className="wf-milestone-check pending" />
                    <span className="wf-milestone-label text-muted">Audiencia</span>
                    <div className="wf-milestone-skeleton">
                      <div className="wf-bar bar-line-light w-60" />
                      <div className="wf-pill-dot dot-light" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Honorarios transferidos */}
              <div className="wf-card wf-card-payment">
                <div className="wf-payment-check-circle">
                  <Check size={22} strokeWidth={2.8} />
                </div>
                <div className="wf-payment-info">
                  <strong>Honorarios transferidos</strong>
                  <p>El hito fue aprobado y los fondos se han liberado a tu cuenta.</p>
                </div>
                <div className="wf-payment-bank-col">
                  <div className="wf-bank-icon-box">
                    <Landmark size={18} strokeWidth={1.8} />
                  </div>
                  <div className="wf-bank-bars">
                    <div className="wf-bar bar-bank w-full" />
                    <div className="wf-bar bar-bank w-full" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Comparison: Traditional vs MatchJurídico */}
        <section className="lawyer-comparison-section wrap">
          <div className="section-head text-center">
            <span className="overline">EL CONTRASTE</span>
            <h2>La práctica legal convencional vs. MatchJurídico</h2>
            <p className="section-subtitle">
              Compara cómo cambia tu día a día profesional cuando la tecnología resuelve la parte administrativa y de cobranza.
            </p>
          </div>

          <div className="comparison-table-wrapper">
            <div className="comparison-column traditional">
              <div className="comparison-col-header">
                <span className="col-badge bad">EJERCICIO TRADICIONAL</span>
                <h3>Modelo convencional</h3>
                <p>Alta incertidumbre y fricción operativa constante.</p>
              </div>
              <div className="comparison-items">
                <div className="comparison-row">
                  <div className="row-icon-x"><X size={16} /></div>
                  <div>
                    <strong>Captación dispersa</strong>
                    <p>Dependencia de recomendaciones esporádicas y llamadas informales sin garantía de contratación.</p>
                  </div>
                </div>
                <div className="comparison-row">
                  <div className="row-icon-x"><X size={16} /></div>
                  <div>
                    <strong>Expedientes caóticos</strong>
                    <p>Fotos borrosas por WhatsApp, audios de 10 minutos y documentos incompletos que exigen días de clasificación.</p>
                  </div>
                </div>
                <div className="comparison-row">
                  <div className="row-icon-x"><X size={16} /></div>
                  <div>
                    <strong>Cobro desgastante</strong>
                    <p>Horas invertidas cobrando anticipos y honorarios, con riesgo real de no pago tras radicar el trabajo.</p>
                  </div>
                </div>
                <div className="comparison-row">
                  <div className="row-icon-x"><X size={16} /></div>
                  <div>
                    <strong>Desorganización de evidencias</strong>
                    <p>Comprobantes perdidos en correos o chats personales, dificultando la rendición de cuentas al cliente.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="comparison-column lexmarket matchjuridico">
              <div className="comparison-col-header">
                <span className="col-badge good">CON MATCHJURÍDICO</span>
                <h3>Tu despacho en MatchJurídico</h3>
                <p>Estructura profesional, seguridad económica y prestigio.</p>
              </div>
              <div className="comparison-items">
                <div className="comparison-row">
                  <div className="row-icon-check"><Check size={16} /></div>
                  <div>
                    <strong>Casos calificados y filtrados</strong>
                    <p>Acceso constante a clientes informados que buscan activamente representación profesional.</p>
                  </div>
                </div>
                <div className="comparison-row">
                  <div className="row-icon-check"><Check size={16} /></div>
                  <div>
                    <strong>Intake legal estructurado</strong>
                    <p>Hechos ordenados cronológicamente, pretensiones claras y documentos adjuntos clasificados desde el día uno.</p>
                  </div>
                </div>
                <div className="comparison-row">
                  <div className="row-icon-check"><Check size={16} /></div>
                  <div>
                    <strong>Custodia protegida de honorarios</strong>
                    <p>El dinero está resguardado en la plataforma antes de que des el primer paso. Cero morosidad.</p>
                  </div>
                </div>
                <div className="comparison-row">
                  <div className="row-icon-check"><Check size={16} /></div>
                  <div>
                    <strong>Despacho digital seguro</strong>
                    <p>Espacio colaborativo con trazabilidad de radicados, bitácora de actuaciones y respaldo documental continuo.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Verification and Institutional Trust Section */}
        <section className="lawyer-verification-section wrap">
          <div className="lawyer-verification-card">
            <div className="verification-content">
              <div className="verification-header-pill">
                <UserCheck size={14} />
                <span>ESTÁNDAR ÉTICO Y PROFESIONAL</span>
              </div>

              <div className="verification-hero-block">
                <div className="tarjeta-illustration-wrap" aria-hidden="true">
                  <svg width="150" height="135" viewBox="0 0 150 135" fill="none" xmlns="http://www.w3.org/2000/svg" className="tarjeta-svg">
                    {/* Ambient warm background glow circle */}
                    <circle cx="68" cy="68" r="62" fill="#FAF3EA" />

                    {/* Back ID card */}
                    <g transform="rotate(-8 60 62)">
                      <rect x="18" y="24" width="86" height="58" rx="7" fill="#FBF8F2" stroke="#EADBCA" strokeWidth="1.2" />
                      <path d="M36 34 C36 31 46 31 46 34 C46 38 41 42 41 44 C41 42 36 38 36 34 Z" stroke="#D1BEA5" strokeWidth="1" fill="#F5ECDE" />
                      <line x1="52" y1="36" x2="86" y2="36" stroke="#E5D8C7" strokeWidth="1.5" strokeLinecap="round" />
                      <line x1="52" y1="42" x2="78" y2="42" stroke="#E5D8C7" strokeWidth="1.2" strokeLinecap="round" />
                    </g>

                    {/* Front ID card */}
                    <g transform="rotate(-1 68 68)">
                      <rect x="24" y="30" width="88" height="60" rx="7" fill="#FFFFFF" stroke="#E8DCCA" strokeWidth="1.2" />
                      <g transform="translate(36, 40) scale(0.7)">
                        <path d="M12 2 C8 4 3 4 3 8 C3 14 8 18 12 21 C16 18 21 14 21 8 C21 4 16 4 12 2 Z" fill="#F6EFE5" stroke="#C8AD8D" strokeWidth="1.2" />
                        <line x1="6" y1="9" x2="18" y2="9" stroke="#C8AD8D" strokeWidth="1" />
                        <line x1="6" y1="13" x2="18" y2="13" stroke="#C8AD8D" strokeWidth="1" />
                        <circle cx="12" cy="11" r="1.5" fill="#C8AD8D" />
                      </g>
                      <line x1="58" y1="46" x2="98" y2="46" stroke="#DFD2C0" strokeWidth="1.6" strokeLinecap="round" />
                      <line x1="58" y1="53" x2="88" y2="53" stroke="#E8DDCE" strokeWidth="1.3" strokeLinecap="round" />
                      <line x1="36" y1="68" x2="80" y2="68" stroke="#EFE4D6" strokeWidth="1.3" strokeLinecap="round" />
                      <line x1="36" y1="74" x2="68" y2="74" stroke="#EFE4D6" strokeWidth="1.3" strokeLinecap="round" />
                    </g>

                    {/* Official Burgundy Verified Wax Seal */}
                    <g transform="translate(104, 76)">
                      <circle cx="0" cy="2" r="19" fill="rgba(80, 20, 30, 0.18)" />
                      <circle cx="0" cy="0" r="18" fill="#5D1622" />
                      <circle cx="0" cy="0" r="15" fill="none" stroke="#872B3B" strokeWidth="1.2" strokeDasharray="2 1" />
                      <path d="M-6 0.5 L-2 4.5 L6 -3.5" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                  </svg>
                </div>

                <div className="verification-title-copy">
                  <h2>Verificación rigurosa <br />con Tarjeta Profesional</h2>
                  <p>
                    Para garantizar la idoneidad técnica y proteger a los usuarios, todos los abogados en MatchJurídico son verificados contra el <strong>Registro Nacional de Abogados (SIRNA)</strong> administrado por el <strong>Consejo Superior de la Judicatura</strong>.
                  </p>
                </div>
              </div>

              {/* Horizontal Process Strip */}
              <div className="verification-process-strip">
                <div className="strip-official-col">
                  <div className="strip-official-icon">
                    <Landmark size={20} strokeWidth={1.8} />
                  </div>
                  <div className="strip-official-text">
                    <strong>Validación oficial</strong>
                    <span>Consulta activa en el Registro Nacional de Abogados (SIRNA)</span>
                  </div>
                </div>

                <div className="strip-vertical-divider" aria-hidden="true" />

                <div className="strip-steps-col">
                  <div className="strip-step">
                    <div className="strip-step-icon">
                      <FileText size={14} />
                    </div>
                    <div className="strip-step-info">
                      <strong>1. Solicitud</strong>
                      <span>Datos del abogado</span>
                    </div>
                  </div>

                  <ChevronRight size={14} className="strip-step-arrow" aria-hidden="true" />

                  <div className="strip-step">
                    <div className="strip-step-icon">
                      <Search size={14} />
                    </div>
                    <div className="strip-step-info">
                      <strong>2. Validación</strong>
                      <span>Consulta en SIRNA</span>
                    </div>
                  </div>

                  <ChevronRight size={14} className="strip-step-arrow" aria-hidden="true" />

                  <div className="strip-step">
                    <div className="strip-step-icon verified-step-icon">
                      <Check size={14} strokeWidth={2.4} />
                    </div>
                    <div className="strip-step-info">
                      <strong>3. Habilitación</strong>
                      <span>Perfil verificado</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 Verification Bullets */}
              <div className="verification-bullets">
                <div className="v-bullet">
                  <div className="v-bullet-icon">
                    <ShieldCheck size={18} strokeWidth={1.9} />
                  </div>
                  <div>
                    <strong>Vigencia y habilitación activa</strong>
                    <span>Validamos que la tarjeta profesional no cuente con sanciones o suspensiones vigentes.</span>
                  </div>
                </div>
                <div className="v-bullet">
                  <div className="v-bullet-icon">
                    <Scale size={18} strokeWidth={1.9} />
                  </div>
                  <div>
                    <strong>Cumplimiento de la Ley 1123 de 2007</strong>
                    <span>Promovemos las mejores prácticas del Código Disciplinario del Abogado en cada interacción.</span>
                  </div>
                </div>
                <div className="v-bullet">
                  <div className="v-bullet-icon">
                    <Award size={18} strokeWidth={1.9} />
                  </div>
                  <div>
                    <strong>Distintivo de verificación en tu perfil</strong>
                    <span>Los clientes visualizan tu insignia oficial de profesional verificado, generando confianza inmediata.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Profile Preview Card */}
            <div className="verification-visual">
              <div className="profile-preview-card">
                <div className="preview-top">
                  <div className="preview-avatar">
                    <img
                      src="/lawyers/camilo-restrepo.jpg"
                      alt="Dr. Camilo Restrepo"
                      className="preview-avatar-img"
                    />
                  </div>
                  <div className="preview-meta">
                    <h4 className="preview-lawyer-name">Dr. Camilo Restrepo</h4>
                    <span className="verified-chip">
                      <Check size={12} strokeWidth={2.4} /> Verificado
                    </span>
                    <span className="preview-spec">Especialista en Derecho Comercial y Litigios</span>
                    <span className="preview-tp">T.P. No. 248.910 del C. S. de la J.</span>
                  </div>
                </div>
                <div className="preview-divider" />
                <div className="preview-stats">
                  <div className="preview-stat-item">
                    <strong>100%</strong>
                    <span>Hitos cumplidos</span>
                  </div>
                  <div className="preview-stat-divider" aria-hidden="true" />
                  <div className="preview-stat-item">
                    <strong>4.9 / 5</strong>
                    <span>Calificación clientes</span>
                  </div>
                  <div className="preview-stat-divider" aria-hidden="true" />
                  <div className="preview-stat-item">
                    <strong>12 años</strong>
                    <span>Experiencia</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="preguntas-abogados" className="lawyer-faq-section wrap">
          <div className="section-head text-center">
            <span className="overline">RESOLVEMOS TUS DUDAS</span>
            <h2>Preguntas frecuentes de abogados</h2>
            <p className="section-subtitle">
              Todo lo que necesitas saber sobre el funcionamiento, pagos y condiciones para profesionales.
            </p>
          </div>

          <div className="faq-accordion">
            {[
              {
                q: '¿Tiene algún costo registrarse como abogado en MatchJurídico?',
                a: 'El registro inicial y la creación de tu perfil profesional son completamente gratuitos. No cobramos mensualidades fijas ni suscripciones obligatorias para empezar. Solo cuando acuerdas un encargo y recibes tus honorarios, se aplica una comisión por servicio de plataforma que incluye la custodia bancaria del dinero y la infraestructura tecnológica.'
              },
              {
                q: '¿Cómo garantiza MatchJurídico el pago de mis honorarios?',
                a: 'Mediante un esquema de custodia previa (escrow). Cuando el cliente aprueba tu propuesta de honorarios, debe fondear el valor acordado para el primer hito antes de que comiences a trabajar. Tú tienes la certeza de que el dinero ya está resguardado en la plataforma, y se libera a tu cuenta una vez acredites el cumplimiento del hito acordado.'
              },
              {
                q: '¿Puedo fijar mis propias tarifas o MatchJurídico impone los precios?',
                a: 'Tienes absoluta autonomía. En MatchJurídico no imponemos tablas rígidas ni fijamos precios mínimos o máximos. Tú evalúas el caso, estimas el tiempo, la complejidad y propones tus honorarios bajo la modalidad que prefieras: valor fijo global, honorarios por hitos procesales o esquemas mixtos conforme a la ética profesional.'
              },
              {
                q: '¿MatchJurídico interviene en mi criterio jurídico o estrategia procesal?',
                a: 'En ningún momento. MatchJurídico es una plataforma tecnológica que facilita el encuentro, la organización del expediente y la custodia segura de pagos. La relación jurídica, el análisis sustancial, la estrategia procesal y el ejercicio profesional corresponden de forma exclusiva y autónoma al abogado apoderado.'
              },
              {
                q: '¿Qué documentos requiero para validar mi cuenta profesional?',
                a: 'Necesitas tu documento de identidad, tu número de Tarjeta Profesional expedida por el Consejo Superior de la Judicatura (CSJ), tu información académica y de especialidad, y tus datos bancarios para la liquidación de honorarios. Nuestro equipo verifica los antecedentes en el SIRNA antes de habilitar tu perfil para recibir casos.'
              },
              {
                q: '¿Cómo se formaliza el poder con el cliente?',
                a: 'Una vez aceptada tu propuesta, la plataforma facilita la generación y firma del poder especial con las facultades expresas que requiere el asunto (conforme al Art. 74 del Código General del Proceso o normas análogas). El poder queda resguardado en el expediente digital con firma y fecha electrónica verificable.'
              }
            ].map((faq, idx) => (
              <div
                key={idx}
                className={`faq-item-card ${activeFaq === idx ? 'open' : ''}`}
                onClick={() => toggleFaq(idx)}
              >
                <div className="faq-question-row">
                  <h4>{faq.q}</h4>
                  <ChevronDown size={20} className="faq-chevron" />
                </div>
                {activeFaq === idx && (
                  <div className="faq-answer-body">
                    <p>{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA Section */}
        <section className="lawyer-final-cta wrap">
          <div className="final-cta-card">
            <Sparkles size={28} className="final-cta-icon" />
            <h2>Lleva tu ejercicio profesional al siguiente nivel.</h2>
            <p>
              Conéctate con clientes reales, trabaja con expedientes listos y ten la seguridad de que tus honorarios están respaldados desde el primer momento.
            </p>
            <div className="final-cta-buttons">
              <Link href="/?auth=signup&role=lawyer" className="button">
                Crear perfil profesional <ArrowRight size={17} />
              </Link>
              <Link
                href="/?auth=login&role=lawyer"
                className="button outline lawyer-account-btn"
                style={{
                  color: '#2c2526',
                  borderColor: '#d4c2b2',
                  background: '#ffffff',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  boxShadow: '0 2px 8px rgba(44, 37, 38, 0.06)'
                }}
              >
                Ya tengo una cuenta
              </Link>
            </div>
            <div className="final-cta-subnote">
              <span>Puedes registrarte con Google, LinkedIn o tu correo institucional. Verificación obligatoria de Tarjeta Profesional.</span>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="wrap">
        <Brand />
        <span>Plataforma tecnológica para el ejercicio legal seguro y transparente en Colombia.</span>
        <div className="footer-links">
          <Link href="/">Inicio</Link>
          <Link href="/abogados">Directorio de Abogados</Link>
          <Link href="/como-funciona">Cómo funciona</Link>
          <Link href="/para-abogados">Para abogados</Link>
        </div>
      </footer>
    </div>
  );
}
