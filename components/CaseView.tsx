'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Download,
  Edit2,
  FileText,
  FolderOpen,
  Lock,
  LockKeyhole,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Users,
  Video,
  X,
  Zap
} from 'lucide-react';
import { api, browserDB } from '@/lib/browser';
import { statusLabels } from '@/lib/shared';
import {
  INTAKE_CATEGORIES,
  type LegalCategoryKey,
  analyzeNarrativeHeuristically
} from '@/lib/intake-engine';
import type { IntakeStage } from './intake/types';
import IntakeProgress from './intake/IntakeProgress';
import Avatar from './Avatar';
import { CaseForm, Field, Modal, UploadBox, type Row } from './Forms';
import { Empty, type WorkProps } from './Workspace';
import { calculateProfileProgress, getFirstIncompleteStep } from '@/lib/lawyer-profile';

const STAGE_ASIDE_INFO: Record<
  string,
  { eyebrow: string; title: string; subtitle: string; image: string }
> = {
  narrative: {
    eyebrow: 'EN TUS PALABRAS',
    title: 'Tu situación.\nEn tus palabras.',
    subtitle: 'Explícanos lo que pasó tal como se lo contarías a alguien de confianza.',
    image: '/intake-situation-desk.png'
  },
  clarification: {
    eyebrow: 'PRECISIÓN JURÍDICA',
    title: 'Algunos detalles\npara entender mejor tu caso.',
    subtitle: 'Preguntas y datos adaptados a tu situación concreta para conectar con el especialista adecuado.',
    image: '/intake-expediente.png'
  },
  evidence: {
    eyebrow: 'EXPEDIENTE PROTEGIDO',
    title: 'Documentos que\npueden ayudar.',
    subtitle: 'Sube contratos, cartas o comprobantes cuando quieras. Todo permanece privado.',
    image: '/intake-expediente.png'
  },
  parties: {
    eyebrow: 'CONFIDENCIALIDAD TOTAL',
    title: 'Información\nprivada.',
    subtitle: 'Tus datos de contacto y la contraparte se mantienen bajo reserva absoluta.',
    image: '/intake-expediente.png'
  },
  review: {
    eyebrow: 'ASISTENCIA INTELIGENTE',
    title: 'Organizamos\ntu información.',
    subtitle: 'Extraemos lo esencial de tu relato para que puedas revisarlo y corregir cualquier detalle.',
    image: '/intake-expediente.png'
  }
};

const money = (n: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(n);

const date = (s: string) =>
  new Date(s).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

const COLOMBIAN_CITIES_LIST = [
  'Bogotá',
  'Medellín',
  'Cali',
  'Barranquilla',
  'Cartagena',
  'Bucaramanga',
  'Pereira',
  'Santa Marta',
  'Ibagué',
  'Cúcuta',
  'Manizales',
  'Pasto',
  'Neiva',
  'Villavicencio',
  'Armenia',
  'Valledupar',
  'Montería',
  'Popayán',
  'Sincelejo',
  'Tunja',
  'Riohacha',
  'Florencia',
  'Yopal',
  'Quibdó'
];

const COMMON_DATE_OPTIONS = [
  'Hoy o ayer',
  'Esta semana',
  'La semana pasada',
  'Hace 2 a 4 semanas',
  'Hace 1 a 3 meses',
  'Hace 3 a 6 meses',
  'Hace 6 a 12 meses',
  'Hace más de 1 año'
];

const CATEGORY_ORDER: LegalCategoryKey[] = [
  'laboral',
  'familia',
  'civil_contractual',
  'comercial',
  'inmobiliario',
  'consumidor',
  'administrativo',
  'penal',
  'transito_responsabilidad',
  'propiedad_intelectual',
  'otro',
  'no_seguro'
];

function getCategoryInfo(rawCat: string) {
  const norm = (rawCat || '').toLowerCase().trim();
  for (const [key, meta] of Object.entries(INTAKE_CATEGORIES)) {
    if (
      key === norm ||
      meta.label.toLowerCase() === norm ||
      meta.shortLabel.toLowerCase() === norm ||
      norm.includes(key) ||
      (meta.shortLabel && norm.includes(meta.shortLabel.toLowerCase()))
    ) {
      return { key: key as LegalCategoryKey, label: meta.label, shortLabel: meta.shortLabel };
    }
  }
  return { key: 'otro' as LegalCategoryKey, label: rawCat || 'Otro asunto', shortLabel: rawCat || 'Otro' };
}

function getFactsList(c: Row | null | undefined): string[] {
  if (!c) return [];
  if (c.ai_result?.facts && c.ai_result.facts.length > 0) {
    return c.ai_result.facts;
  }
  const extracted = analyzeNarrativeHeuristically(c.description || c.public_summary || '').extractedFacts;
  if (extracted && extracted.length > 0) {
    return extracted;
  }
  const sentences = (c.description || '')
    .split(/[.;\n]+/)
    .map((s: string) => s.trim())
    .filter((s: string) => s.length > 15);
  return sentences.length > 0
    ? sentences.slice(0, 4)
    : ['Relato aportado por el cliente en su espacio privado.'];
}

const caseDetailCache: Record<string, Row> = {};

export default function CaseView(props: WorkProps & { id: string; onBack: () => void }) {
  const { id, run, busy, onNotice, session } = props;
  const [data, setData] = useState<Row | null>(() => caseDetailCache[id] || null);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('overview');
  const [stage, setStage] = useState<IntakeStage>('review');
  const [editDescription, setEditDescription] = useState('');
  const [editCounterparty, setEditCounterparty] = useState('');
  const [modal, setModal] = useState('');
  const [showVerificationGuard, setShowVerificationGuard] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null);
  const [professional, setProfessional] = useState<Row | null>(null);
  const [lawyerId, setLawyerId] = useState('');
  const [uploadProgress, setUploadProgress] = useState('');
  const [showAreaPanel, setShowAreaPanel] = useState(false);
  const [editingField, setEditingField] = useState<'summary' | 'goal' | 'counterparty' | null>(null);
  const [editSummary, setEditSummary] = useState('');
  const [editGoal, setEditGoal] = useState('');
  const [selectedDateOption, setSelectedDateOption] = useState('La semana pasada');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  async function refresh() {
    const next = await api('cases/' + id);
    if (next) caseDetailCache[id] = next;
    setData(next);
  }

  useEffect(() => {
    if (data?.case) {
      setEditDescription(data.case.description || data.case.public_summary || '');
      setEditCounterparty(data.case.counterparty || '');
      setEditSummary(data.case.public_summary || '');
      setEditGoal(data.case.service || '');
    }
  }, [data?.case]);

  useEffect(() => {
    let active = true;
    setLoadError('');
    if (caseDetailCache[id]) {
      setData(caseDetailCache[id]);
    } else {
      setData(null);
    }
    api('cases/' + id)
      .then((d) => {
        if (active) {
          if (d) caseDetailCache[id] = d;
          setData(d);
        }
      })
      .catch((e) => {
        if (active) setLoadError(e.message);
      });

    const update = () => {
      api('cases/' + id)
        .then((d) => {
          if (active) {
            if (d) caseDetailCache[id] = d;
            setData(d);
          }
        })
        .catch(() => {});
    };

    window.addEventListener('lexmarket-update', update);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        api('cases/' + id)
          .then((d) => {
            if (active) setData(d);
          })
          .catch(() => {});
      }
    }, 15000);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('lexmarket-update', update);
    };
  }, [id]);

  const c = data?.case;
  const owner = !!data?.owner;
  const hasPrivate = !!data?.private;

  async function action(path: string, payload: Row = {}, method = 'POST') {
    await api('cases/' + id + '/' + path, method, payload);
    await refresh();
    setModal('');
  }

  function name(lid: string) {
    return data?.professionals.find((p: Row) => p.id === lid)?.name || 'Profesional';
  }

  async function showProfessional(lid: string) {
    setProfessional(await api('professionals/' + lid));
    setModal('professional');
  }

  async function files(list: File[]) {
    if (!list.length) return;
    await run(async () => {
      const failed: string[] = [];
      for (let i = 0; i < list.length; i++) {
        setUploadProgress(`${i + 1} de ${list.length}: ${list[i].name}`);
        try {
          const form = new FormData();
          form.append('file', list[i]);
          await api('cases/' + id + '/documents', 'POST', form);
        } catch (e) {
          failed.push(list[i].name + ': ' + (e instanceof Error ? e.message : 'No se pudo subir'));
        }
      }
      setUploadProgress('');
      await refresh();
      if (failed.length) throw new Error(failed.join(' · '));
      onNotice('Archivos recibidos. Los estamos preparando para que puedas usarlos en tu caso.');
    });
  }

  async function download(d: Row) {
    const { data: s } = await browserDB()!.auth.getSession();
    const r = await fetch('/api/documents/' + d.id, {
      headers: { Authorization: 'Bearer ' + s.session?.access_token }
    });
    if (!r.ok) throw new Error((await r.json()).error);
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = d.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadAgreement(p: Row) {
    const lawyerName = name(p.lawyer_id);
    const createdStr = p.created_at ? date(p.created_at) : new Date().toLocaleDateString('es-CO');
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"/><title>Hoja de Acuerdo — MatchJurídico</title><style>body{font-family:Georgia,serif;max-width:760px;margin:40px auto;padding:0 24px;color:#1e191a;line-height:1.6}h1{color:#722f37;font-size:24px;margin-bottom:4px}.meta{color:#6a5e60;font-size:13px;margin-bottom:24px}.box{border:1px solid #ebdccc;border-radius:12px;padding:18px 20px;margin-bottom:16px;background:#fbf8f3}.box h3{margin:0 0 8px;font-size:14px;text-transform:uppercase;letter-spacing:.5px;color:#722f37;font-family:sans-serif}.price{font-size:26px;font-weight:700;color:#1e191a}.foot{margin-top:28px;font-size:12px;color:#6a5e60;border-top:1px solid #ebdccc;padding-top:14px;font-family:sans-serif}@media print{.noprint{display:none}}</style></head><body><h1>Hoja de Acuerdo de Acompañamiento Legal</h1><p class="meta">Documento de referencia generado en MatchJurídico · ${createdStr}</p><div class="box"><h3>Datos del caso y profesional</h3><p><strong>Caso:</strong> ${String(c?.title || '').replace(/</g, '&lt;')}</p><p><strong>Área / Ciudad:</strong> ${String(c?.category || '').replace(/</g, '&lt;')} · ${String(c?.city || 'Colombia').replace(/</g, '&lt;')}</p><p><strong>Abogado seleccionado:</strong> ${String(lawyerName).replace(/</g, '&lt;')}</p></div><div class="box"><h3>Honorarios y plazo estimado</h3><div class="price">${money(p.amount)} COP</div><p><strong>Duración estimada:</strong> ${p.days} días desde el inicio acordado (no equivale a plazo judicial).</p><p><strong>Forma de pago, impuestos y gastos:</strong> ${String(p.payment_terms || '').replace(/</g, '&lt;')}</p></div><div class="box"><h3>Alcance y entregables incluidos</h3><p style="white-space:pre-wrap">${String(p.scope || '').replace(/</g, '&lt;')}</p></div><div class="box"><h3>Exclusiones (no incluido)</h3><p style="white-space:pre-wrap">${String(p.exclusions || '').replace(/</g, '&lt;')}</p></div><p class="foot">Esta hoja resume las condiciones aceptadas en MatchJurídico. Las partes deberán formalizar el encargo y otorgar el poder legal correspondiente cuando la actuación lo requiera.</p><button class="noprint" onclick="window.print()" style="margin-top:14px;padding:10px 18px;background:#722f37;color:#fff;border:0;border-radius:8px;cursor:pointer">Imprimir / Guardar como PDF</button></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (!win) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `acuerdo-${id.slice(0, 8)}.html`;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  function exportCase() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'matchjuridico-' + id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!data || !c) {
    return (
      <div className="case-detail-root">
        <div className="case-detail-breadcrumb-row">
          <button className="back-button-quiet" onClick={props.onBack}>
            <ArrowLeft size={16} /> Volver
          </button>
        </div>
        {loadError ? (
          <div className="notice-panel error" role="alert">
            {loadError}
          </div>
        ) : (
          <div className="case-detail-skeleton" role="status" aria-label="Abriendo tu espacio">
            <div className="case-detail-skeleton-hero" />
            <div className="case-detail-skeleton-grid">
              <div className="case-detail-skeleton-main" />
              <div className="case-detail-skeleton-aside" />
            </div>
          </div>
        )}
      </div>
    );
  }

  const activeRequests = (data.requests || []).filter((r: Row) => r.state === 'granted');
  const chatRequests = (data.requests || []).filter((r: Row) => r.state === 'requested' || r.state === 'granted');
  const activeLawyer = owner ? lawyerId || activeRequests[0]?.lawyer_id || chatRequests[0]?.lawyer_id : session.user.id;
  const ownRequest = (data.requests || []).find((r: Row) => r.lawyer_id === session.user.id);
  const selectedLawyer = c.selected_lawyer === session.user.id;

  const catInfo = getCategoryInfo(c?.category);
  const factsList = getFactsList(c);
  const isDraft = c.status === 'draft';
  const currentAside = STAGE_ASIDE_INFO[stage] || STAGE_ASIDE_INFO.review;

  return (
    <div className="case-detail-root">
      {/* 1. Public View if Viewer is not owner and case has no private access granted */}
      {!hasPrivate ? (
        <>
          <div className="case-detail-breadcrumb-row">
            <button className="back-button-quiet" onClick={props.onBack}>
              <ArrowLeft size={15} />
              <span>Volver a {props.me.profile.role === 'lawyer' ? 'los casos' : 'mi espacio'}</span>
            </button>
          </div>

          <section className="case-panel public-case-panel">
            <div className="public-icon-box">
              <FileText size={24} />
            </div>
            <h2 className="case-panel-title">Una primera mirada</h2>
            <p className="preserve case-body-text">{c.public_summary}</p>
            <div className="private-callout-box">
              <LockKeyhole size={22} className="callout-lock-icon" />
              <div>
                <h3>El expediente se comparte con autorización</h3>
                <p>
                  Cuéntale al cliente cómo podrías ayudarle. Si autoriza tu acceso, podrás revisar los documentos y enviar una propuesta.
                </p>
              </div>
            </div>
            {ownRequest ? (
              <div className="public-case-actions" style={{ marginTop: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: '14px 16px', background: '#faf6f1', border: '1px solid #e6ddd2', borderRadius: 14 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="case-pill status-pill" style={{ alignSelf: 'flex-start' }}>
                    {ownRequest.state === 'requested' ? 'Conexión activa · Chat disponible' : statusLabels[ownRequest.state]}
                  </span>
                  {ownRequest.state === 'requested' && (
                    <span style={{ fontSize: 12.5, color: '#6a5e60' }}>
                      Ya puedes conversar directamente con el cliente y solicitarle acceso a los documentos privados desde el chat.
                    </span>
                  )}
                </div>
                {ownRequest.state !== 'revoked' && (
                  <button
                    type="button"
                    className="button button-burgundy small"
                    onClick={() => {
                      if (props.me?.profile?.role === 'lawyer' && props.me?.profile?.verification !== 'verified') {
                        setShowVerificationGuard(true);
                      } else {
                        props.onChat?.(id, session.user.id);
                      }
                    }}
                  >
                    <MessageCircle size={15} />
                    Abrir chat con el cliente
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                className="button button-burgundy"
                onClick={() => {
                  if (props.me?.profile?.role === 'lawyer' && props.me?.profile?.verification !== 'verified') {
                    setShowVerificationGuard(true);
                  } else {
                    setModal('access');
                  }
                }}
              >
                Me interesa este caso <ArrowRight size={16} />
              </button>
            )}

            {data.documents.length > 0 && (
              <div className="preview-docs-block">
                <h3>Documentos de vista previa</h3>
                <p className="microcopy">Copias seleccionadas por el cliente para la revisión inicial.</p>
                <div className="preview-docs-list">
                  {data.documents.map((d: Row) => (
                    <button
                      type="button"
                      className="preview-doc-chip"
                      key={d.id}
                      onClick={() => run(() => download(d))}
                    >
                      <Download size={14} />
                      <span>{d.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </>
      ) : isDraft ? (
        /* DRAFT INTERFACE: Identical to the intake popup, rendered directly at the top with fully interactive stepper */
        <div className="case-stage-card-wrapper">
          {/* Top Bar with Stepper */}
          <header className="case-stage-top-bar">
            <div className="case-stage-top-left">
              <button className="back-button-quiet" onClick={props.onBack}>
                <ArrowLeft size={15} />
                <span>Volver a mi espacio</span>
              </button>
            </div>

            <div className="case-stage-top-stepper">
              <IntakeProgress
                currentStage={stage}
                completedStages={new Set(['narrative', 'clarification', 'evidence', 'parties', 'review'])}
                onNavigateStage={(stg) => setStage(stg)}
              />
            </div>

            <div className="case-stage-top-right">
              <span className="case-pill status-pill status-draft">
                <span className="pill-dot burgundy" />
                Borrador
              </span>
            </div>
          </header>

          {/* 2-Column Split Stage */}
          <div className="case-stage-grid">
            {/* Left Column: Contextual Narrative & Reassurance matching active step */}
            <aside className="case-page-aside">
              <div className="aside-top">
                <div className="aside-narrative-copy">
                  <span className="eyebrow aside-eyebrow">
                    <span className="tiny-dot" /> {currentAside.eyebrow}
                  </span>
                  <h2 className="aside-headline">{currentAside.title}</h2>
                  <p className="aside-sub">{currentAside.subtitle}</p>
                </div>
              </div>

              <div className="aside-visual-wrapper">
                <img
                  src={currentAside.image}
                  alt="Expediente"
                  className="aside-atmospheric-img"
                />
              </div>

              <div className="aside-bottom">
                <p className="intake-private-notice">
                  <Lock size={14} className="lock-icon" />
                  <span>Por ahora, todo se guarda bajo tu control en este espacio privado.</span>
                </p>
              </div>
            </aside>

            {/* Right Column: Dynamic Stage Content */}
            <main className="case-page-main">
              {stage === 'narrative' && (
                <div className="case-editor-step-wrap">
                  <div className="step-header">
                    <h1 className="editorial-headline">Tu situación. En tus palabras.</h1>
                    <p className="step-sub">
                      Explícanos lo ocurrido con tranquilidad. Puedes modificar o ampliar tu relato antes de compartir tu caso.
                    </p>
                  </div>

                  <div className="case-narrative-field-wrap">
                    <textarea
                      className="case-narrative-textarea"
                      rows={8}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Cuéntanos qué sucedió, quiénes están involucrados y cuál es tu situación actual..."
                    />
                  </div>

                  <div className="case-privacy-callout-card">
                    <ShieldCheck size={20} className="privacy-shield-icon" />
                    <div>
                      <h4>Tus palabras quedan guardadas de forma privada</h4>
                      <p>
                        Solo tú puedes ver este relato completo mientras el caso esté en borrador. Al compartirlo, se generará una síntesis anónima.
                      </p>
                    </div>
                  </div>

                  <div className="case-stage-nav-footer">
                    <button type="button" className="text-button quiet-action" onClick={props.onBack}>
                      <ArrowLeft size={16} /> Volver a mi espacio
                    </button>
                    <button
                      type="button"
                      className="button button-burgundy"
                      onClick={async () => {
                        if (editDescription !== (c.description || c.public_summary)) {
                          await run(async () => {
                            await api('cases/' + id, 'PATCH', {
                              description: editDescription,
                            });
                            await refresh();
                            onNotice('Relato de tu situación actualizado.');
                          });
                        }
                        setStage('clarification');
                      }}
                    >
                      Continuar a Detalles <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {stage === 'clarification' && (
                <div className="case-editor-step-wrap">
                  <div className="step-header">
                    <h1 className="editorial-headline">Detalles para entender mejor tu caso.</h1>
                    <p className="step-sub">
                      Ajusta el área jurídica sugerida, lo que deseas resolver, las fechas clave y tu ubicación.
                    </p>
                  </div>

                  <div className="extracted-overview-card">
                    <div className="summary-category-bar compact-view">
                      <div className="category-meta">
                        <span className="provisional-tag">ÁREA LEGAL SUGERIDA</span>
                        <div className="category-current-badge-row">
                          <span className="current-area-badge">
                            <span className="area-indicator-dot" />
                            {catInfo.label}
                          </span>
                        </div>
                      </div>
                      {owner && (
                        <button
                          type="button"
                          className="button outline small select-area-btn"
                          onClick={() => setShowAreaPanel(true)}
                        >
                          <Edit2 size={13} />
                          <span>Seleccionar área legal</span>
                        </button>
                      )}
                    </div>

                    <div className="summary-details-list">
                      <article className="summary-field-row">
                        <div className="field-meta">
                          <span className="field-title">Lo que buscas resolver</span>
                          {editingField === 'goal' ? (
                            <div className="inline-edit-box">
                              <input
                                type="text"
                                value={editGoal}
                                onChange={(e) => setEditGoal(e.target.value)}
                              />
                              <div className="inline-edit-actions">
                                <button
                                  type="button"
                                  className="button small button-burgundy"
                                  onClick={async () => {
                                    await run(async () => {
                                      await api('cases/' + id, 'PATCH', { service: editGoal });
                                      await refresh();
                                      setEditingField(null);
                                      onNotice('Objetivo actualizado.');
                                    });
                                  }}
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  className="text-button"
                                  onClick={() => setEditingField(null)}
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="field-value">{c.service || 'Entender mis opciones y posibles reclamaciones.'}</p>
                          )}
                        </div>
                        {editingField !== 'goal' && owner && (
                          <button
                            type="button"
                            className="text-button small-edit"
                            onClick={() => {
                              setEditGoal(c.service || 'Entender mis opciones y posibles reclamaciones.');
                              setEditingField('goal');
                            }}
                          >
                            <Edit2 size={13} /> Editar
                          </button>
                        )}
                      </article>

                      <div className="summary-two-col">
                        <article className="summary-field-box direct-selector-box">
                          <div className="box-header">
                            <span className="box-title">
                              <Calendar size={14} /> Fechas importantes
                            </span>
                            <span className="direct-selected-badge">
                              <Check size={11} strokeWidth={2.5} /> Definida
                            </span>
                          </div>
                          <div className="direct-picker-container">
                            <div className="direct-picker-wrap">
                              <select
                                className="direct-picker-select"
                                value={selectedDateOption}
                                onChange={async (e) => {
                                  const val = e.target.value;
                                  setSelectedDateOption(val);
                                  if (val === 'Atención urgente') {
                                    await run(async () => {
                                      await api('cases/' + id, 'PATCH', { urgency: 'urgent' });
                                      await refresh();
                                      onNotice('Prioridad urgente indicada.');
                                    });
                                  }
                                }}
                                aria-label="Seleccionar fecha importante"
                              >
                                {COMMON_DATE_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                                <option value="Atención urgente">Atención urgente</option>
                              </select>
                              <ChevronDown size={15} className="direct-picker-arrow" />
                            </div>
                          </div>
                        </article>

                        <article className="summary-field-box direct-selector-box">
                          <div className="box-header">
                            <span className="box-title">
                              <MapPin size={14} /> Ciudad / Ubicación
                            </span>
                            {c.city && (
                              <span className="direct-selected-badge">
                                <Check size={11} strokeWidth={2.5} /> Definida
                              </span>
                            )}
                          </div>
                          <div className="direct-picker-container">
                            <div className="direct-picker-wrap">
                              <select
                                className="direct-picker-select"
                                value={c.city || ''}
                                onChange={async (e) => {
                                  const val = e.target.value;
                                  if (val) {
                                    await run(async () => {
                                      await api('cases/' + id, 'PATCH', { city: val });
                                      await refresh();
                                      onNotice('Ciudad actualizada a ' + val);
                                    });
                                  }
                                }}
                                aria-label="Seleccionar ciudad o ubicación"
                              >
                                <option value="">Seleccionar ciudad...</option>
                                {c.city && !COLOMBIAN_CITIES_LIST.includes(c.city) && (
                                  <option value={c.city}>{c.city}</option>
                                )}
                                {COLOMBIAN_CITIES_LIST.map((city) => (
                                  <option key={city} value={city}>
                                    {city}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown size={15} className="direct-picker-arrow" />
                            </div>
                          </div>
                        </article>
                      </div>
                    </div>
                  </div>

                  <div className="case-stage-nav-footer">
                    <button type="button" className="text-button quiet-action" onClick={() => setStage('narrative')}>
                      <ArrowLeft size={16} /> Volver a Tu situación
                    </button>
                    <button type="button" className="button button-burgundy" onClick={() => setStage('evidence')}>
                      Continuar a Documentos <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {stage === 'evidence' && (
                <div className="case-editor-step-wrap">
                  <div className="step-header">
                    <h1 className="editorial-headline">Documentos de apoyo.</h1>
                    <p className="step-sub">
                      Adjunta contratos, cartas, comprobantes o notas. Todo permanece privado y bajo tu control.
                    </p>
                  </div>

                  {owner && c.status !== 'closed' && (
                    <UploadBox onFiles={files} busy={busy} />
                  )}

                  {uploadProgress && <p role="status" className="upload-progress-text">{uploadProgress}</p>}

                  <div className="summary-docs-header">
                    <span className="facts-header">Documentos en tu expediente ({data.documents.length}):</span>
                  </div>

                  {data.documents.length > 0 ? (
                    <div className="document-list-stack">
                      {data.documents.map((d: Row) => (
                        <div className="document-item-row" key={d.id}>
                          <div className="doc-item-icon">
                            <FileText size={18} />
                          </div>
                          <div className="doc-item-info">
                            <b>{d.name}</b>
                            <small>{(d.size / 1024).toFixed(0)} KB · {statusLabels[d.state]}</small>
                          </div>
                          <div className="doc-item-actions">
                            <button
                              type="button"
                              className="icon-button"
                              onClick={() => run(() => download(d))}
                              title="Descargar"
                            >
                              <Download size={16} />
                            </button>
                            {owner && (
                              <button
                                type="button"
                                className="icon-button danger"
                                onClick={() => {
                                  setSelected(d);
                                  setModal('delete-file');
                                }}
                                title="Eliminar"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="case-empty-evidence-box">
                      <FileText size={32} style={{ margin: '0 auto 8px', color: '#6b2d3e', display: 'block' }} />
                      <p>No has adjuntado documentos aún. Son opcionales y puedes añadirlos en cualquier momento.</p>
                    </div>
                  )}

                  <div className="case-stage-nav-footer">
                    <button type="button" className="text-button quiet-action" onClick={() => setStage('clarification')}>
                      <ArrowLeft size={16} /> Volver a Detalles
                    </button>
                    <button type="button" className="button button-burgundy" onClick={() => setStage('parties')}>
                      Continuar a Privacidad <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {stage === 'parties' && (
                <div className="case-editor-step-wrap">
                  <div className="step-header">
                    <h1 className="editorial-headline">Privacidad y partes involucradas.</h1>
                    <p className="step-sub">
                      Protegemos tu identidad y los datos de cualquier persona o entidad relacionada.
                    </p>
                  </div>

                  <div className="extracted-overview-card">
                    <div className="summary-details-list">
                      <article className="summary-field-row">
                        <div className="field-meta">
                          <span className="field-title">
                            <Lock size={13} className="inline-lock-icon" /> Contraparte o persona involucrada
                          </span>
                          {editingField === 'counterparty' ? (
                            <div className="inline-edit-box">
                              <input
                                type="text"
                                value={editCounterparty}
                                onChange={(e) => setEditCounterparty(e.target.value)}
                                placeholder="Empresa, institución o particular involucrado..."
                              />
                              <div className="inline-edit-actions">
                                <button
                                  type="button"
                                  className="button small button-burgundy"
                                  onClick={async () => {
                                    await run(async () => {
                                      await api('cases/' + id, 'PATCH', { counterparty: editCounterparty });
                                      await refresh();
                                      setEditingField(null);
                                      onNotice('Contraparte actualizada.');
                                    });
                                  }}
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  className="text-button"
                                  onClick={() => setEditingField(null)}
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="field-value">
                              {c.counterparty || 'No especificada (opcional)'}
                            </p>
                          )}
                        </div>
                        {editingField !== 'counterparty' && owner && (
                          <button
                            type="button"
                            className="text-button small-edit"
                            onClick={() => {
                              setEditCounterparty(c.counterparty || '');
                              setEditingField('counterparty');
                            }}
                          >
                            <Edit2 size={13} /> Editar
                          </button>
                        )}
                      </article>
                    </div>

                    <div className="case-privacy-callout-card" style={{ marginTop: '16px' }}>
                      <ShieldCheck size={20} className="privacy-shield-icon" />
                      <div>
                        <h4>Garantía de confidencialidad absoluta</h4>
                        <p>
                          Tu identidad y los nombres de terceros no son públicos en ningún momento. Los abogados en la plataforma solo ven un resumen general sin nombres hasta que decidas autorizar el acceso formalmente.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="case-stage-nav-footer">
                    <button type="button" className="text-button quiet-action" onClick={() => setStage('evidence')}>
                      <ArrowLeft size={16} /> Volver a Documentos
                    </button>
                    <button type="button" className="button button-burgundy" onClick={() => setStage('review')}>
                      Continuar a Revisión <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {stage === 'review' && (
                <div>
                  <div className="step-header summary-step-header">
                    <h1 className="editorial-headline summary-compact-title">Esto es lo que entendimos.</h1>
                    <p className="step-sub summary-compact-sub">
                      Revisa si los puntos clave son correctos o edita cualquier detalle antes de continuar.
                    </p>
                  </div>

                  <div className="extracted-overview-card">
                    {/* 1. Legal Area Bar */}
                    <div className="summary-category-bar compact-view">
                      <div className="category-meta">
                        <span className="provisional-tag">ÁREA LEGAL SUGERIDA (PROVISIONAL)</span>
                        <div className="category-current-badge-row">
                          <span className="current-area-badge">
                            <span className="area-indicator-dot" />
                            {catInfo.label}
                          </span>
                        </div>
                      </div>

                      {owner && (
                        <button
                          type="button"
                          className="button outline small select-area-btn"
                          onClick={() => setShowAreaPanel(true)}
                        >
                          <Edit2 size={13} />
                          <span>Seleccionar área legal</span>
                        </button>
                      )}
                    </div>

                    {/* 2. Structured Insights List */}
                    <div className="summary-details-list">
                      {/* Situation Summary */}
                      <article className="summary-field-row">
                        <div className="field-meta">
                          <span className="field-title">Resumen público para abogados</span>
                          {editingField === 'summary' ? (
                            <div className="inline-edit-box">
                              <textarea
                                rows={3}
                                aria-label="Resumen público para abogados" maxLength={2000} value={editSummary}
                                onChange={(e) => setEditSummary(e.target.value)}
                              />
                              <div className="inline-edit-actions">
                                <button
                                  type="button"
                                  className="button small button-burgundy"
                                  onClick={async () => {
                                    await run(async () => {
                                      await api('cases/' + id, 'PATCH', {
                                        public_summary: editSummary
                                      });
                                      await refresh();
                                      setEditingField(null);
                                      onNotice('Resumen actualizado.');
                                    });
                                  }}
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  className="text-button"
                                  onClick={() => setEditingField(null)}
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="field-value">{c.public_summary || 'Escribe un resumen sin datos personales.'}</p>
                          )}
                        </div>
                        {editingField !== 'summary' && owner && (
                          <button
                            type="button"
                            className="text-button small-edit"
                            onClick={() => {
                              setEditSummary(c.public_summary || '');
                              setEditingField('summary');
                            }}
                          >
                            <Edit2 size={13} /> Editar
                          </button>
                        )}
                      </article>

                      {/* Desired Outcome */}
                      <article className="summary-field-row">
                        <div className="field-meta">
                          <span className="field-title">Lo que buscas resolver</span>
                          {editingField === 'goal' ? (
                            <div className="inline-edit-box">
                              <input
                                type="text"
                                value={editGoal}
                                onChange={(e) => setEditGoal(e.target.value)}
                              />
                              <div className="inline-edit-actions">
                                <button
                                  type="button"
                                  className="button small button-burgundy"
                                  onClick={async () => {
                                    await run(async () => {
                                      await api('cases/' + id, 'PATCH', { service: editGoal });
                                      await refresh();
                                      setEditingField(null);
                                      onNotice('Objetivo actualizado.');
                                    });
                                  }}
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  className="text-button"
                                  onClick={() => setEditingField(null)}
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="field-value">{c.service || 'Entender mis opciones y posibles reclamaciones.'}</p>
                          )}
                        </div>
                        {editingField !== 'goal' && owner && (
                          <button
                            type="button"
                            className="text-button small-edit"
                            onClick={() => {
                              setEditGoal(c.service || 'Entender mis opciones y posibles reclamaciones.');
                              setEditingField('goal');
                            }}
                          >
                            <Edit2 size={13} /> Editar
                          </button>
                        )}
                      </article>

                      {/* Two-column selectors: Dates & City */}
                      <div className="summary-two-col">
                        <article className="summary-field-box direct-selector-box">
                          <div className="box-header">
                            <span className="box-title">
                              <Calendar size={14} /> Fechas importantes
                            </span>
                            <span className="direct-selected-badge">
                              <Check size={11} strokeWidth={2.5} /> Definida
                            </span>
                          </div>

                          <div className="direct-picker-container">
                            <div className="direct-picker-wrap">
                              <select
                                className="direct-picker-select"
                                value={selectedDateOption}
                                onChange={async (e) => {
                                  const val = e.target.value;
                                  setSelectedDateOption(val);
                                  if (val === 'Atención urgente') {
                                    await run(async () => {
                                      await api('cases/' + id, 'PATCH', { urgency: 'urgent' });
                                      await refresh();
                                      onNotice('Prioridad urgente indicada.');
                                    });
                                  }
                                }}
                                aria-label="Seleccionar fecha importante"
                              >
                                {COMMON_DATE_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                                <option value="Atención urgente">Atención urgente</option>
                              </select>
                              <ChevronDown size={15} className="direct-picker-arrow" />
                            </div>
                          </div>
                        </article>

                        <article className="summary-field-box direct-selector-box">
                          <div className="box-header">
                            <span className="box-title">
                              <MapPin size={14} /> Ciudad / Ubicación
                            </span>
                            {c.city && (
                              <span className="direct-selected-badge">
                                <Check size={11} strokeWidth={2.5} /> Definida
                              </span>
                            )}
                          </div>

                          <div className="direct-picker-container">
                            <div className="direct-picker-wrap">
                              <select
                                className="direct-picker-select"
                                value={c.city || ''}
                                onChange={async (e) => {
                                  const val = e.target.value;
                                  if (val) {
                                    await run(async () => {
                                      await api('cases/' + id, 'PATCH', { city: val });
                                      await refresh();
                                      onNotice('Ciudad actualizada a ' + val);
                                    });
                                  }
                                }}
                                aria-label="Seleccionar ciudad o ubicación"
                              >
                                <option value="">Seleccionar ciudad...</option>
                                {c.city && !COLOMBIAN_CITIES_LIST.includes(c.city) && (
                                  <option value={c.city}>{c.city}</option>
                                )}
                                {COLOMBIAN_CITIES_LIST.map((city) => (
                                  <option key={city} value={city}>
                                    {city}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown size={15} className="direct-picker-arrow" />
                            </div>
                          </div>
                        </article>
                      </div>

                      {/* Key facts list */}
                      {factsList.length > 0 && (
                        <div className="facts-section">
                          <span className="facts-header">Hechos clave identificados:</span>
                          <ul className="facts-list">
                            {factsList.map((fact: string, i: number) => (
                              <li key={i}>
                                <Check size={14} className="fact-check" />
                                <span>{fact}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Attached Documents Row */}
                      <div className="summary-documents-row">
                        <div className="summary-docs-header">
                          <span className="facts-header">
                            Documentos aportados ({data.documents.length}):
                          </span>
                          {owner && (
                            <label className="inline-add-doc-btn">
                              <Plus size={13} />
                              <span>Agregar documentos</span>
                              <input
                                type="file"
                                multiple
                                hidden
                                onChange={(e) => {
                                  const list = Array.from(e.target.files || []);
                                  if (list.length) void files(list);
                                }}
                              />
                            </label>
                          )}
                        </div>
                        {data.documents.length > 0 ? (
                          <div className="summary-docs-chips-wrap">
                            {data.documents.map((d: Row) => (
                              <div key={d.id} className="summary-doc-pill">
                                <FileText size={14} className="doc-pill-icon" />
                                <button
                                  type="button"
                                  className="doc-pill-name"
                                  onClick={() => run(() => download(d))}
                                  title={`Descargar ${d.name}`}
                                >
                                  {d.name}
                                </button>
                                <button
                                  type="button"
                                  className="doc-pill-action"
                                  onClick={() => run(() => download(d))}
                                  aria-label={`Descargar ${d.name}`}
                                >
                                  <Download size={13} />
                                </button>
                                {owner && (
                                  <button
                                    type="button"
                                    className="doc-pill-action danger"
                                    onClick={() => {
                                      setSelected(d);
                                      setModal('delete-file');
                                    }}
                                    aria-label={`Eliminar ${d.name}`}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="summary-docs-empty-hint">
                            No has adjuntado documentos aún. Son opcionales y permanecen 100% privados.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Actions */}
                  <div className="case-stage-nav-footer">
                    <button
                      type="button"
                      className="text-button quiet-action"
                      onClick={props.onBack}
                    >
                      <ArrowLeft size={16} /> Volver a mi espacio
                    </button>

                    <div className="summary-forward-actions">
                      {owner && (
                        <button
                          type="button"
                          className="button button-burgundy case-publish-button"
                          onClick={() => setModal('publish')}
                        >
                          Compartir caso <ArrowRight size={17} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </main>
          </div>
        </div>
      ) : (
        /* PUBLISHED / ACTIVE INTERFACE: Architectural Legal Editorial Dossier */
        <>
          {(() => {
            const pendingReqs = data.requests.filter((r: Row) => r.state === 'requested');
            const grantedReqs = data.requests.filter((r: Row) => r.state === 'granted');
            const activeReqs = data.requests.filter((r: Row) => r.state !== 'revoked');
            const pendingProps = data.proposals.filter((p: Row) => p.status === 'pending');
            const acceptedProp = data.proposals.find((p: Row) => p.status === 'accepted');
            const firstChatLawyerId =
              acceptedProp?.lawyer_id ||
              pendingProps[0]?.lawyer_id ||
              grantedReqs[0]?.lawyer_id ||
              pendingReqs[0]?.lawyer_id ||
              '';
            const createdLabel = c.created_at
              ? new Date(c.created_at).toLocaleDateString('es-CO', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : '';

            // 5-Step Lifecycle Calculation (0-indexed)
            const currentStepIdx =
              c.status === 'closed'
                ? 5
                : c.status === 'engaged'
                ? 4
                : c.status === 'published'
                ? 2
                : 1;

            const lifecycleSteps = [
              { title: 'Caso preparado', sub: 'Información y documentos' },
              { title: 'Publicado', sub: 'Visible para abogados' },
              { title: 'Recibiendo propuestas', sub: 'Abogados revisan tu caso' },
              { title: 'Abogado elegido', sub: 'Confirmas la representación' },
              { title: 'Caso en curso', sub: 'Gestión y seguimiento' },
            ];

            const statusPillClass =
              c.status === 'engaged'
                ? 'is-engaged'
                : c.status === 'closed'
                ? 'is-closed'
                : c.status === 'review' || c.status === 'draft'
                ? 'is-review'
                : '';

            const heroTitle =
              c.status === 'engaged' && acceptedProp
                ? `Caso en acompañamiento con ${name(acceptedProp.lawyer_id)}`
                : c.status === 'closed'
                ? 'Acompañamiento finalizado'
                : c.status === 'review'
                ? 'Tu caso está en revisión'
                : pendingProps.length > 0
                ? `Tienes ${pendingProps.length} ${pendingProps.length === 1 ? 'propuesta lista' : 'propuestas listas'} para revisar`
                : 'Tu caso está recibiendo propuestas';

            const heroSubtitle =
              c.status === 'engaged' && acceptedProp
                ? `Acuerdo documentado por ${money(acceptedProp.amount)} COP · Mantén el seguimiento, documentos y conversaciones aquí.`
                : c.status === 'closed'
                ? 'Puedes consultar tu historial, descargar documentos o dejar una valoración del servicio.'
                : c.status === 'review'
                ? 'Nuestro equipo está validando tu publicación anónima. Tus documentos siguen privados.'
                : pendingProps.length > 0
                ? 'Compara honorarios, alcance y tiempos estimados, o conversa por chat y videollamada antes de elegir.'
                : grantedReqs.length > 0
                ? `${grantedReqs.length} ${grantedReqs.length === 1 ? 'abogado está revisando' : 'abogados están revisando'} tu expediente y podría enviarte una propuesta próximamente.`
                : pendingReqs.length > 0
                ? `${pendingReqs.length} ${pendingReqs.length === 1 ? 'abogado verificado solicitó' : 'abogados verificados solicitaron'} revisar tu expediente. Revisa su perfil o conversa primero.`
                : 'Tu caso ya es visible de forma anónima para especialistas verificados. También puedes invitar abogados directamente.';

            const proposalsCountForTab = owner
              ? data.proposals.length > 0
                ? data.proposals.length
                : activeReqs.length
              : data.proposals.length;

            return (
              <>
                <header className="case-ed-header">
                  <div className="case-ed-top-row">
                    <div className="case-ed-title-col">
                      <button type="button" className="case-ed-back" onClick={props.onBack}>
                        <ArrowLeft size={14} />
                        <span>Volver a {owner ? 'mis casos' : 'casos'}</span>
                      </button>

                      <div className="case-ed-title-line">
                        <h1>{c.title || 'Tu expediente'}</h1>
                        <span className={`case-ed-status-pill ${statusPillClass}`}>
                          <span className="dot" />
                          {statusLabels[c.status] || 'Recibiendo propuestas'}
                        </span>
                      </div>

                      <div className="case-ed-meta-line">
                        <Scale size={14} />
                        <span>{catInfo.label}</span>
                        <span className="case-ed-meta-sep">·</span>
                        <span>{c.city || 'Colombia'}</span>
                        {createdLabel && (
                          <>
                            <span className="case-ed-meta-sep">·</span>
                            <span>Creado el {createdLabel}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="case-ed-header-actions">
                      <div className="case-ed-more-wrap">
                        <button
                          type="button"
                          className="case-ed-icon-btn"
                          aria-label="Más opciones del caso"
                          onClick={() => setMoreMenuOpen((v) => !v)}
                        >
                          <MoreHorizontal size={17} />
                        </button>
                        {moreMenuOpen && (
                          <div className="case-ed-more-menu" role="menu">
                            {owner && props.onExploreDirectory && c.status === 'published' && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMoreMenuOpen(false);
                                  props.onExploreDirectory?.({ category: c.category });
                                }}
                              >
                                <Users size={14} /> Invitar abogados
                              </button>
                            )}
                            {acceptedProp && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMoreMenuOpen(false);
                                  downloadAgreement(acceptedProp);
                                }}
                              >
                                <Download size={14} /> Hoja de Acuerdo (PDF)
                              </button>
                            )}
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                exportCase();
                              }}
                            >
                              <Download size={14} /> Exportar expediente
                            </button>
                          </div>
                        )}
                      </div>

                      {owner && ['published', 'review'].includes(c.status) && (
                        <button
                          type="button"
                          className="case-ed-outline-btn"
                          onClick={() =>
                            run(async () => {
                              await action('pause');
                              onNotice('Caso pausado. Ahora puedes editarlo en borrador.');
                            })
                          }
                          disabled={busy}
                        >
                          Pausar caso
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 5-Step Lifecycle Stepper */}
                  <div className="case-ed-stepper" aria-label="Progreso del caso">
                    {lifecycleSteps.map((st, idx) => {
                      const isDone = idx < currentStepIdx;
                      const isCurrent = idx === currentStepIdx;
                      return (
                        <div
                          key={st.title}
                          className={`case-ed-step ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''}`}
                        >
                          <span className="case-ed-step-circle">
                            {isDone ? <Check size={14} strokeWidth={2.8} /> : idx + 1}
                          </span>
                          <strong>{st.title}</strong>
                          <small>{st.sub}</small>
                        </div>
                      );
                    })}
                  </div>

                  {/* Editorial Status Hero Banner with Courthouse Architectural Watermark */}
                  <section className="case-ed-hero-banner" aria-label="Estado actual del caso">
                    <svg
                      className="case-ed-hero-watermark"
                      viewBox="0 0 220 120"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M110 10L110 24" stroke="currentColor" strokeWidth="2" />
                      <path d="M88 44C88 31 98 22 110 22C122 22 132 31 132 44" stroke="currentColor" strokeWidth="2" />
                      <path d="M76 48H144" stroke="currentColor" strokeWidth="2" />
                      <path d="M40 62L110 46L180 62H40Z" stroke="currentColor" strokeWidth="2" />
                      <path d="M48 62V110M66 62V110M84 62V110M102 62V110M118 62V110M136 62V110M154 62V110M172 62V110" stroke="currentColor" strokeWidth="3.5" />
                      <path d="M24 110H196M18 116H202" stroke="currentColor" strokeWidth="2.5" />
                    </svg>

                    <div className="case-ed-hero-left">
                      <div className={`case-ed-hero-emblem ${c.status === 'engaged' ? 'is-emerald' : ''}`}>
                        <Scale size={22} />
                      </div>
                      <div className="case-ed-hero-copy">
                        <h2>{heroTitle}</h2>
                        <p>{heroSubtitle}</p>
                      </div>
                    </div>

                    <div className="case-ed-hero-actions">
                      {owner && c.status === 'published' && (
                        <>
                          {pendingProps.length > 0 || activeReqs.length > 0 ? (
                            <button
                              type="button"
                              className="case-ed-primary-btn"
                              onClick={() => setTab('proposals')}
                            >
                              <Users size={15} />
                              {pendingProps.length > 0
                                ? `Ver propuestas (${pendingProps.length})`
                                : `Ver propuestas (${activeReqs.length})`}
                            </button>
                          ) : props.onExploreDirectory ? (
                            <button
                              type="button"
                              className="case-ed-primary-btn"
                              onClick={() => props.onExploreDirectory?.({ category: c.category })}
                            >
                              <Users size={15} /> Invitar abogados
                            </button>
                          ) : null}

                          {firstChatLawyerId && (
                            <button
                              type="button"
                              className="case-ed-secondary-btn"
                              onClick={() => props.onChat?.(id, firstChatLawyerId)}
                            >
                              <MessageCircle size={15} /> Conversar
                            </button>
                          )}
                        </>
                      )}

                      {owner && c.status === 'engaged' && acceptedProp && (
                        <>
                          <button
                            type="button"
                            className="case-ed-primary-btn"
                            onClick={() => props.onChat?.(id, acceptedProp.lawyer_id)}
                          >
                            <MessageCircle size={15} /> Conversar
                          </button>
                          <button
                            type="button"
                            className="case-ed-secondary-btn"
                            onClick={() => downloadAgreement(acceptedProp)}
                          >
                            <Download size={15} /> Hoja de Acuerdo
                          </button>
                        </>
                      )}

                      {!owner && c.status === 'published' && (
                        <button
                          type="button"
                          className="case-ed-primary-btn"
                          onClick={() => {
                            if (props.me?.profile?.role === 'lawyer' && props.me?.profile?.verification !== 'verified') {
                              setShowVerificationGuard(true);
                            } else {
                              setModal('proposal');
                            }
                          }}
                        >
                          <Plus size={15} /> Preparar propuesta
                        </button>
                      )}
                    </div>
                  </section>
                </header>

                {/* Crisp Icon-First Tab Bar */}
                <nav className="case-ed-tabs" aria-label="Secciones del caso">
                  {[
                    { id: 'overview', label: 'Resumen', icon: FileText },
                    { id: 'documents', label: `Documentos (${data.documents.length})`, icon: FolderOpen },
                    {
                      id: 'proposals',
                      label: owner
                        ? proposalsCountForTab > 0
                          ? `Propuestas (${proposalsCountForTab})`
                          : 'Propuestas'
                        : 'Mi propuesta',
                      icon: Users,
                    },
                    { id: 'messages', label: 'Conversaciones', icon: MessageCircle },
                    { id: 'progress', label: 'Seguimiento', icon: TrendingUp },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      aria-current={tab === item.id ? 'page' : undefined}
                      className={`case-ed-tab ${tab === item.id ? 'active' : ''}`}
                    >
                      <item.icon size={15} />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </nav>

                {owner && c.status === 'review' && (
                  <p className="notice-panel" role="status">
                    Tu caso está en revisión. Puedes pausarlo para editarlo en cualquier momento. Los documentos siguen privados.
                    {c.moderation_note ? ` Observación: ${c.moderation_note}` : ''}
                  </p>
                )}
              </>
            );
          })()}

          {/* Overview Tab — Architectural 2-Column Layout matching Reference */}
          {tab === 'overview' && (
            (() => {
              const pendingReqs = data.requests.filter((r: Row) => r.state === 'requested');
              const grantedReqs = data.requests.filter((r: Row) => r.state === 'granted');
              const pendingProps = data.proposals.filter((p: Row) => p.status === 'pending');
              const acceptedProp = data.proposals.find((p: Row) => p.status === 'accepted');
              const recentEvents = [...(data.events || [])].reverse().slice(0, 4);
              const primaryDoc = data.documents[0];

              const nextActionTitle = 'Tu próxima acción';
              const nextActionDesc =
                c.status === 'engaged' && acceptedProp
                  ? `Mantén comunicación directa con ${name(acceptedProp.lawyer_id)} y consulta los hitos del proceso.`
                  : pendingProps.length > 0
                  ? 'Revisa la propuesta del abogado que está interesado y decide si deseas conversar o elegirla.'
                  : pendingReqs.length > 0
                  ? `${pendingReqs.length} ${pendingReqs.length === 1 ? 'abogado solicitó' : 'abogados solicitaron'} acceso a tu expediente. Revisa su perfil o conversa primero.`
                  : grantedReqs.length > 0
                  ? 'El abogado autorizado está revisando tu caso. Puedes conversar mientras prepara su propuesta.'
                  : 'Invita directamente a especialistas verificados para recibir propuestas más rápido.';

              const nextActionBtn =
                c.status === 'engaged' && acceptedProp
                  ? { label: 'Conversar', onClick: () => props.onChat?.(id, acceptedProp.lawyer_id) }
                  : pendingProps.length > 0
                  ? { label: 'Ver propuesta', onClick: () => setTab('proposals') }
                  : pendingReqs.length > 0
                  ? { label: 'Revisar acceso', onClick: () => setTab('proposals') }
                  : grantedReqs.length > 0
                  ? { label: 'Conversar', onClick: () => props.onChat?.(id, grantedReqs[0].lawyer_id) }
                  : props.onExploreDirectory
                  ? { label: 'Invitar abogados', onClick: () => props.onExploreDirectory?.({ category: c.category }) }
                  : { label: 'Ver propuestas', onClick: () => setTab('proposals') };

              return (
                <div className="case-ed-overview-grid">
                  {/* Left Main Card: Resumen del caso */}
                  <section className="ed-card">
                    <div className="ed-card-head">
                      <h2 className="ed-card-title">
                        <Zap size={17} /> Resumen del caso
                      </h2>
                    </div>

                    <p className="case-ed-summary-text">{c.public_summary || c.description}</p>

                    {/* 3-Column Structured Metadata Tiles */}
                    <div className="case-ed-meta-tiles">
                      <div className="case-ed-meta-tile">
                        <div className="case-ed-meta-tile-icon">
                          <ShieldCheck size={16} />
                        </div>
                        <div>
                          <small>Área legal</small>
                          <strong title={catInfo.label}>{catInfo.label}</strong>
                        </div>
                      </div>

                      <div className="case-ed-meta-tile">
                        <div className="case-ed-meta-tile-icon">
                          <MapPin size={16} />
                        </div>
                        <div>
                          <small>Ubicación</small>
                          <strong title={c.city || 'Colombia'}>{c.city || 'Colombia'}</strong>
                        </div>
                      </div>

                      <div className="case-ed-meta-tile">
                        <div className="case-ed-meta-tile-icon">
                          <Zap size={16} />
                        </div>
                        <div>
                          <small>Urgencia</small>
                          <span className={`case-ed-urgency-chip ${c.urgency === 'urgent' ? '' : 'is-normal'}`}>
                            {c.urgency === 'urgent' ? 'Atención prioritaria' : 'Estándar'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Hechos principales */}
                    {factsList.length > 0 && (
                      <div className="case-ed-facts-block">
                        <span className="case-ed-section-label">Hechos principales</span>
                        <ul className="case-ed-facts-list">
                          {factsList.map((fact: string, i: number) => (
                            <li key={i}>
                              <Check size={14} />
                              <span>{fact}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Documento principal */}
                    <div className="case-ed-primary-doc">
                      <span className="case-ed-section-label">
                        {data.documents.length > 0
                          ? `Documento principal (${data.documents.length})`
                          : 'Documentos del expediente'}
                      </span>

                      {primaryDoc ? (
                        <div className="case-ed-primary-doc-row">
                          <div className="case-ed-doc-chip">
                            <FileText size={16} />
                            <button
                              type="button"
                              className="case-ed-doc-name"
                              onClick={() => run(() => download(primaryDoc))}
                              title={`Descargar ${primaryDoc.name}`}
                            >
                              {primaryDoc.name}
                            </button>
                            <button
                              type="button"
                              className="case-ed-doc-dl"
                              onClick={() => run(() => download(primaryDoc))}
                              aria-label={`Descargar ${primaryDoc.name}`}
                            >
                              <Download size={14} />
                            </button>
                          </div>

                          <button
                            type="button"
                            className="ed-card-link"
                            onClick={() => setTab('documents')}
                          >
                            Ver todos los documentos →
                          </button>
                        </div>
                      ) : (
                        <div className="case-ed-primary-doc-row">
                          <span style={{ fontSize: '13px', color: '#7a6f6d' }}>
                            Aún no has adjuntado documentos de soporte.
                          </span>
                          <button
                            type="button"
                            className="ed-card-link"
                            onClick={() => setTab('documents')}
                          >
                            Adjuntar documento →
                          </button>
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Right Rail: 3 Signature Executive Cards */}
                  <aside className="case-ed-rail">
                    {/* 1. Rose-Blush Tu próxima acción */}
                    <section className="ed-next-action-card" aria-label="Tu próxima acción">
                      <div className="ed-next-action-left">
                        <Zap size={18} className="ed-next-action-icon" />
                        <div>
                          <h3>{nextActionTitle}</h3>
                          <p>{nextActionDesc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="ed-next-action-cta"
                        onClick={nextActionBtn.onClick}
                      >
                        {nextActionBtn.label}
                      </button>
                    </section>

                    {/* 2. Privacidad y acceso */}
                    <section className="ed-card" style={{ padding: '20px 22px' }}>
                      <div className="ed-card-head" style={{ marginBottom: '12px' }}>
                        <h3 className="ed-card-title" style={{ fontSize: '15px' }}>
                          <Lock size={15} /> Privacidad y acceso
                        </h3>
                        {owner && (
                          <button
                            type="button"
                            className="ed-card-link"
                            onClick={() => setTab('proposals')}
                          >
                            Administrar
                          </button>
                        )}
                      </div>

                      <div className={`ed-privacy-strip ${activeRequests.length === 0 ? 'is-neutral' : ''}`}>
                        {activeRequests.length > 0 ? <Check size={14} strokeWidth={2.6} /> : <Lock size={14} />}
                        <span>
                          {activeRequests.length > 0
                            ? `${activeRequests.length} ${activeRequests.length === 1 ? 'abogado con acceso autorizado' : 'abogados con acceso autorizado'}`
                            : 'Expediente protegido · Sin accesos activos'}
                        </span>
                      </div>

                      <ul className="ed-check-list">
                        <li>
                          <Check size={13} />
                          <span>
                            <strong>Puede ver:</strong> área, ciudad y resumen del caso.
                          </span>
                        </li>
                        <li>
                          <Check size={13} />
                          <span>
                            <strong>Bajo autorización:</strong> tu identidad, relato detallado y documentos.
                          </span>
                        </li>
                      </ul>
                    </section>

                    {/* 3. Actividad reciente (Vertical Dot Timeline) */}
                    <section className="ed-card" style={{ padding: '20px 22px' }}>
                      <div className="ed-card-head" style={{ marginBottom: '14px' }}>
                        <h3 className="ed-card-title" style={{ fontSize: '15px' }}>
                          <Clock size={15} /> Actividad reciente
                        </h3>
                        <button
                          type="button"
                          className="ed-card-link"
                          onClick={() => setTab('progress')}
                        >
                          Ver historial
                        </button>
                      </div>

                      {recentEvents.length > 0 ? (
                        <ul className="ed-timeline-list">
                          {recentEvents.map((ev: Row) => (
                            <li key={ev.id} className="ed-timeline-item">
                              <span className="ed-timeline-dot" />
                              <strong>{ev.title}</strong>
                              <small>{date(ev.created_at)}</small>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p style={{ margin: 0, fontSize: '12.5px', color: '#7a6f6d' }}>
                          Las novedades de tu expediente aparecerán aquí en tiempo real.
                        </p>
                      )}
                    </section>
                  </aside>
                </div>
              );
            })()
          )}

          {/* 7. Documents Tab */}
          {tab === 'documents' && (
            <section className="case-panel">
              <div className="case-panel-header">
                <div>
                  <h2 className="case-panel-title">Todo lo que ayuda a entender tu caso</h2>
                  <p className="case-panel-subtitle">
                    El escrito principal, pruebas, respuestas recibidas o notas que quieras compartir.
                  </p>
                </div>
                <div className="panel-lock-icon-box">
                  <LockKeyhole size={20} />
                </div>
              </div>

              {c.status !== 'closed' && (owner || selectedLawyer) && (
                <UploadBox onFiles={files} busy={busy} />
              )}

              <p className="microcopy">
                Sube contratos, cartas, facturas, capturas o pruebas en PDF, Word o imagen. Tus archivos permanecen privados y solo podrá verlos el abogado que tú autorices.
              </p>

              {uploadProgress && <p role="status" className="upload-progress-text">{uploadProgress}</p>}

              <div className="document-list-stack">
                {data.documents.map((d: Row) => (
                  <div className="document-item-row" key={d.id}>
                    <div className="doc-item-icon">
                      <FileText size={18} />
                    </div>
                    <div className="doc-item-info">
                      <b>{d.name}</b>
                      <small>{(d.size / 1024).toFixed(0)} KB · {statusLabels[d.state]}</small>
                      {d.extraction_note && <small className="doc-note">{d.extraction_note}</small>}
                    </div>
                    <div className="doc-item-actions">
                      <button
                        type="button"
                        className="button outline small doc-action-btn"
                        aria-label={'Descargar ' + d.name}
                        disabled={d.state !== 'clean' || busy}
                        onClick={() => run(() => download(d))}
                      >
                        <Download size={15} />
                        <span>Descargar</span>
                      </button>
                      {owner && d.state === 'clean' && (
                        <button
                          type="button"
                          className="button outline small"
                          onClick={() => {
                            setSelected(d);
                            setModal('preview-file');
                          }}
                        >
                          {d.preview_shared ? 'Retirar vista previa' : 'Compartir copia'}
                        </button>
                      )}
                      {owner && (
                        <button
                          type="button"
                          className="icon-button danger"
                          aria-label={'Eliminar ' + d.name}
                          disabled={busy}
                          onClick={() => {
                            setSelected(d);
                            setModal('delete-file');
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {!data.documents.length && (
                <p className="muted-notice">Todavía no hay archivos. No necesitas subirlos todos de una vez.</p>
              )}
            </section>
          )}

          {/* 8. Proposals Tab — Unified Executive 2-Column Workspace */}
          {tab === 'proposals' && (
            (() => {
              const profMap: Record<string, Row> = Object.fromEntries(
                (data.professionals || []).map((pr: Row) => [pr.id, pr])
              );
              const pendingProposals = data.proposals.filter((p: Row) => p.status === 'pending');
              const grantedCount = data.requests.filter((r: Row) => r.state === 'granted').length;
              const activeInterestedCount = data.requests.filter((r: Row) => r.state !== 'revoked').length;

              return (
                <div className="proposals-workspace-grid">
                  <div className="proposals-workspace-main">
                    {/* Formal Proposals First when present (or Lawyer's own proposal panel) */}
                    {(data.proposals.length > 0 || !owner) && (
                      <section className="case-panel" style={{ marginBottom: 0 }}>
                        <div className="case-proposals-section-header" style={{ marginTop: 0, marginBottom: '16px' }}>
                          <div>
                            <h2 className="case-panel-title" style={{ marginBottom: '4px' }}>
                              {owner ? `Propuestas formales (${data.proposals.length})` : 'Tu propuesta profesional'}
                            </h2>
                            <p className="case-panel-subtitle" style={{ margin: 0 }}>
                              {owner
                                ? 'Compara honorarios, entregables incluidos, exclusiones y plazos antes de decidir.'
                                : 'Presenta una propuesta clara con alcance, exclusiones, plazo y forma de pago.'}
                            </p>
                          </div>
                          {!owner && c.status === 'published' && (
                            <button
                              type="button"
                              className="button button-burgundy small"
                              onClick={() => {
                                if (props.me?.profile?.role === 'lawyer' && props.me?.profile?.verification !== 'verified') {
                                  setShowVerificationGuard(true);
                                } else {
                                  setModal('proposal');
                                }
                              }}
                            >
                              <Plus size={15} /> Preparar propuesta
                            </button>
                          )}
                        </div>

                        {owner && pendingProposals.length >= 2 && (
                          <div className="proposals-compare-strip">
                            <span>
                              <strong>Comparativa rápida ({pendingProposals.length} propuestas):</strong>{' '}
                              Desde {money(Math.min(...pendingProposals.map((p: Row) => Number(p.amount) || 0)))} COP ·{' '}
                              Plazo desde {Math.min(...pendingProposals.map((p: Row) => Number(p.days) || 1))} días
                            </span>
                            <small>Puedes conversar por chat o videollamada antes de elegir.</small>
                          </div>
                        )}

                        {data.proposals.length > 0 ? (
                          <div className="proposals-exec-stack">
                            {data.proposals.map((p: Row) => {
                              const prof = profMap[p.lawyer_id] || {};
                              return (
                                <article className="exec-proposal-card" key={p.id}>
                                  <div className="exec-proposal-head">
                                    <div className="candidate-identity">
                                      <Avatar name={name(p.lawyer_id)} url={prof.avatar_url} />
                                      <div>
                                        <div className="candidate-name-row">
                                          <button
                                            type="button"
                                            className="candidate-name-link"
                                            onClick={() => run(() => showProfessional(p.lawyer_id))}
                                          >
                                            {name(p.lawyer_id)}
                                          </button>
                                          {prof.verification === 'verified' && (
                                            <span
                                              className="candidate-verified-pill"
                                              title="Tarjeta profesional validada ante el Consejo Superior de la Judicatura"
                                            >
                                              <ShieldCheck size={12} /> Abogado verificado
                                            </span>
                                          )}
                                        </div>
                                        <span className="candidate-meta-line">
                                          {prof.city || 'Colombia'}
                                          {Array.isArray(prof.specialties) && prof.specialties.length > 0
                                            ? ` · ${prof.specialties.slice(0, 2).join(', ')}`
                                            : ''}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="exec-proposal-price-pill">
                                      <strong>{money(p.amount)} COP</strong>
                                      <span>{p.days} días estimados · {statusLabels[p.status]}</span>
                                    </div>
                                  </div>

                                  <div className="exec-proposal-body-grid">
                                    <div className="exec-proposal-detail-box">
                                      <h4>Qué incluye</h4>
                                      <p className="preserve">{p.scope}</p>
                                    </div>
                                    <div className="exec-proposal-detail-box muted-box">
                                      <h4>Qué queda fuera</h4>
                                      <p className="preserve">{p.exclusions}</p>
                                    </div>
                                  </div>

                                  <div className="exec-proposal-terms">
                                    <span><strong>Forma de pago:</strong> {p.payment_terms}</span>
                                    <small>El plazo estimado corresponde a la gestión del abogado, no a tiempos judiciales.</small>
                                  </div>

                                  <div className="exec-proposal-actions">
                                    {owner && p.status === 'pending' && c.status === 'published' && (
                                      <>
                                        <button
                                          type="button"
                                          className="button button-burgundy small"
                                          disabled={busy}
                                          onClick={() => {
                                            setSelected(p);
                                            setModal('accept');
                                          }}
                                        >
                                          Elegir esta propuesta <ArrowRight size={15} />
                                        </button>
                                        <button
                                          type="button"
                                          className="button outline small"
                                          onClick={() => props.onChat?.(id, p.lawyer_id)}
                                        >
                                          <MessageCircle size={15} /> Chatear / Videollamada
                                        </button>
                                      </>
                                    )}
                                    {p.status === 'accepted' && (
                                      <button
                                        type="button"
                                        className="button outline small"
                                        onClick={() => downloadAgreement(p)}
                                      >
                                        <Download size={15} /> Descargar Hoja de Acuerdo
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="text-button"
                                      onClick={() => run(() => showProfessional(p.lawyer_id))}
                                    >
                                      Ver perfil completo
                                    </button>
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        ) : (
                          <Empty
                            title="Explica cómo puedes ayudar"
                            text="Define entregables, límites, tiempos y honorarios. El cliente podrá comparar y decidir con claridad."
                          />
                        )}
                      </section>
                    )}

                    {/* Unified Candidate Cards (Profesionales interesados + Control de acceso integrados) */}
                    {owner && (
                      <section className="case-panel" style={{ marginBottom: 0 }}>
                        <div className="case-panel-header" style={{ marginBottom: '18px' }}>
                          <div>
                            <h2 className="case-panel-title" style={{ marginBottom: '4px' }}>
                              Profesionales en tu caso ({data.requests.length})
                            </h2>
                            <p className="case-panel-subtitle" style={{ margin: 0 }}>
                              Revisa su perfil, controla el acceso a tus documentos y conversa por chat o videollamada. Autorizar acceso no equivale a contratar.
                            </p>
                          </div>
                        </div>

                        {data.requests.length > 0 ? (
                          <div className="candidates-exec-stack">
                            {data.requests.map((r: Row) => {
                              const prof = profMap[r.lawyer_id] || {};
                              const lawyerProposal = data.proposals.find((p: Row) => p.lawyer_id === r.lawyer_id);
                              const isGranted = r.state === 'granted';
                              const isRevoked = r.state === 'revoked';
                              const reqDate = r.created_at
                                ? new Date(r.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
                                : '';
                              return (
                                <article className={`candidate-card-exec ${isRevoked ? 'is-revoked' : ''}`} key={r.id}>
                                  <div className="candidate-card-left">
                                    <div className="candidate-top-bar">
                                      <div className="candidate-identity">
                                        <Avatar name={name(r.lawyer_id)} url={prof.avatar_url} />
                                        <div>
                                          <div className="candidate-name-row">
                                            <button
                                              type="button"
                                              className="candidate-name-link"
                                              onClick={() => run(() => showProfessional(r.lawyer_id))}
                                            >
                                              {name(r.lawyer_id)}
                                            </button>
                                            {prof.verification === 'verified' && (
                                              <span
                                                className="candidate-verified-pill"
                                                title="Tarjeta profesional validada ante el Consejo Superior de la Judicatura"
                                              >
                                                <ShieldCheck size={12} /> Abogado verificado
                                              </span>
                                            )}
                                          </div>
                                          <span className="candidate-meta-line">
                                            {prof.city || 'Colombia'}
                                            {Array.isArray(prof.specialties) && prof.specialties.length > 0
                                              ? ` · ${prof.specialties.slice(0, 3).join(', ')}`
                                              : ''}
                                            {reqDate ? ` · Interesado el ${reqDate}` : ''}
                                          </span>
                                        </div>
                                      </div>

                                      <span
                                        className={`case-status-badge ${
                                          lawyerProposal
                                            ? 'status-published'
                                            : isGranted
                                            ? 'status-granted'
                                            : isRevoked
                                            ? 'status-closed'
                                            : 'status-draft'
                                        }`}
                                      >
                                        <span className="dot" />
                                        {lawyerProposal
                                          ? 'Propuesta enviada'
                                          : isGranted
                                          ? 'Expediente autorizado'
                                          : isRevoked
                                          ? 'Acceso retirado'
                                          : 'Solicita acceso'}
                                      </span>
                                    </div>

                                    {r.note && (
                                      <div className="candidate-note-quote">
                                        <small>Mensaje inicial del abogado</small>
                                        <p>{r.note}</p>
                                      </div>
                                    )}

                                    <div className="candidate-permissions-strip" aria-label="Permisos actuales de este profesional">
                                      <span className="perm-chip granted">
                                        <Check size={12} /> Resumen anónimo
                                      </span>
                                      <span className={`perm-chip ${isGranted ? 'granted' : 'locked'}`}>
                                        {isGranted ? <Check size={12} /> : <Lock size={11} />}
                                        {isGranted
                                          ? `Documentos (${data.documents.length})`
                                          : 'Documentos bloqueados'}
                                      </span>
                                      <span className={`perm-chip ${isGranted ? 'granted' : 'locked'}`}>
                                        {isGranted ? <Check size={12} /> : <Lock size={11} />}
                                        {isGranted ? 'Expediente completo' : 'Identidad anónima'}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="candidate-card-actions">
                                    <span className="candidate-action-hint">
                                      {lawyerProposal
                                        ? `Propuesta por ${money(lawyerProposal.amount)} COP`
                                        : isGranted
                                        ? 'Revisando tu caso · Esperando su propuesta formal'
                                        : isRevoked
                                        ? 'Este profesional ya no puede ver tus documentos'
                                        : 'Puedes hablar primero sin compartir archivos'}
                                    </span>

                                    {isGranted ? (
                                      <>
                                        <button
                                          type="button"
                                          className="button button-burgundy small"
                                          style={{ width: '100%' }}
                                          onClick={() => {
                                            setLawyerId(r.lawyer_id);
                                            props.onChat?.(id, r.lawyer_id);
                                          }}
                                        >
                                          <MessageCircle size={15} /> Chatear / Videollamada
                                        </button>
                                        <button
                                          type="button"
                                          className="button outline small"
                                          style={{ width: '100%' }}
                                          onClick={() => run(() => showProfessional(r.lawyer_id))}
                                        >
                                          Ver perfil completo
                                        </button>
                                        <button
                                          type="button"
                                          className="candidate-revoke-link"
                                          disabled={busy}
                                          onClick={() => {
                                            setSelected(r);
                                            setModal('revoke');
                                          }}
                                        >
                                          Retirar acceso al expediente
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          type="button"
                                          className="button button-burgundy small"
                                          style={{ width: '100%' }}
                                          disabled={busy}
                                          onClick={() => {
                                            setSelected(r);
                                            setModal('grant');
                                          }}
                                        >
                                          Autorizar expediente
                                        </button>
                                        {r.state === 'requested' && (
                                          <button
                                            type="button"
                                            className="button outline small"
                                            style={{ width: '100%' }}
                                            onClick={() => props.onChat?.(id, r.lawyer_id)}
                                          >
                                            <Video size={14} /> Hablar primero
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          className="candidate-profile-quiet"
                                          onClick={() => run(() => showProfessional(r.lawyer_id))}
                                        >
                                          Ver perfil completo →
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="candidates-empty-box">
                            <Users size={26} style={{ color: '#6b2d3e' }} />
                            <h4>Aún no hay solicitudes en este caso</h4>
                            <p>
                              Tu caso ya está visible de forma anónima para especialistas verificados. También puedes invitar directamente a abogados del directorio.
                            </p>
                            {props.onExploreDirectory && (
                              <button
                                type="button"
                                className="button small"
                                onClick={() => props.onExploreDirectory?.({ category: c.category })}
                              >
                                Explorar e invitar abogados <ArrowRight size={14} />
                              </button>
                            )}
                          </div>
                        )}
                      </section>
                    )}
                  </div>

                  {/* Right Summary & Expectations Rail */}
                  {owner && (
                    <aside className="proposals-workspace-rail">
                      <div className="trust-side-card">
                        <h3>Resumen de postulaciones</h3>
                        <div className="rail-kpi-grid">
                          <div className="rail-kpi-cell">
                            <span>Interesados</span>
                            <b>{activeInterestedCount}</b>
                          </div>
                          <div className="rail-kpi-cell">
                            <span>Con acceso</span>
                            <b>{grantedCount}</b>
                          </div>
                          <div className="rail-kpi-cell" style={{ gridColumn: '1 / -1' }}>
                            <span>Propuestas formales recibidas</span>
                            <b>{data.proposals.length}</b>
                          </div>
                        </div>
                        {data.proposals.length === 0 && (
                          <p style={{ marginTop: '14px', marginBottom: 0, fontSize: '12.5px', lineHeight: 1.6, color: '#6d6160' }}>
                            {grantedCount > 0
                              ? 'Los abogados con acceso están evaluando tu caso. En cuanto envíen su propuesta con honorarios y alcance, podrás compararla aquí.'
                              : 'Cuando autorices a uno o más profesionales, podrán revisar tus documentos y enviarte propuestas formales por escrito.'}
                          </p>
                        )}
                      </div>

                      <div className="trust-side-card warm">
                        <h3>
                          <ShieldCheck size={16} style={{ color: '#6b2d3e' }} /> ¿Quieres comparar más opciones?
                        </h3>
                        <p>
                          Hablar con 2 o 3 especialistas te da claridad sobre la estrategia, los tiempos y los honorarios justos para tu caso.
                        </p>
                        {props.onExploreDirectory && (
                          <button
                            type="button"
                            className="button outline small"
                            style={{ width: '100%' }}
                            onClick={() => props.onExploreDirectory?.({ category: c.category })}
                          >
                            Invitar abogados del directorio <ArrowRight size={14} />
                          </button>
                        )}
                      </div>
                    </aside>
                  )}
                </div>
              );
            })()
          )}

          {/* 9. Messages Tab */}
          {tab === 'messages' && (
            <section className="case-panel">
              <div className="case-chat-panel-head">
                <h2 className="case-panel-title">Hablemos del siguiente paso</h2>
                <p className="case-panel-subtitle" style={{ marginBottom: 0 }}>
                  {owner
                    ? 'Conversa directamente por chat o videollamada con cada abogado conectado a tu caso antes de decidir.'
                    : 'Conversación privada con el cliente para resolver dudas, coordinar documentos y presentar tu propuesta.'}
                </p>
              </div>

              {owner ? (
                chatRequests.length > 0 ? (
                  <div className="case-chat-list">
                    {chatRequests.map((r: Row) => {
                      const lawyerName = name(r.lawyer_id);
                      const isGranted = r.state === 'granted';
                      const initials = lawyerName
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part: string) => part[0]?.toUpperCase() || '')
                        .join('');
                      return (
                        <div key={r.lawyer_id} className="case-chat-row">
                          <div className="case-chat-row-left">
                            <div className="case-chat-row-avatar" aria-hidden="true">
                              {initials || 'A'}
                            </div>
                            <div className="case-chat-row-info">
                              <div className="case-chat-row-title">
                                <strong>{lawyerName}</strong>
                                <span className={`case-ed-status-pill ${isGranted ? 'is-engaged' : 'is-review'}`}>
                                  <span className="dot" />
                                  {isGranted ? 'Acceso al expediente autorizado' : 'Chat activo · Sin acceso a documentos'}
                                </span>
                              </div>
                              <p className="case-chat-row-note">
                                {isGranted
                                  ? 'Puede revisar tus documentos y enviarte una propuesta formal.'
                                  : 'Ya pueden chatear o hacer videollamada. Autoriza el expediente cuando quieras que vea tus documentos.'}
                              </p>
                            </div>
                          </div>

                          <div className="case-chat-row-actions">
                            {!isGranted && (
                              <button
                                type="button"
                                className="case-ed-outline-btn"
                                onClick={() => {
                                  setSelected(r);
                                  setModal('grant');
                                }}
                              >
                                Autorizar expediente
                              </button>
                            )}
                            <button
                              type="button"
                              className="button button-burgundy small"
                              onClick={() => props.onChat?.(id, r.lawyer_id)}
                            >
                              <MessageCircle size={15} />
                              Abrir conversación
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <Empty
                    title="El primer encuentro está por llegar"
                    text="Cuando invites a un abogado o un especialista muestre interés en tu caso, podrás conversar aquí en un clic."
                  />
                )
              ) : ownRequest && (ownRequest.state === 'requested' || ownRequest.state === 'granted') ? (
                <div className="case-chat-list">
                  <div className="case-chat-row">
                    <div className="case-chat-row-left">
                      <div className="case-chat-row-avatar" aria-hidden="true">
                        C
                      </div>
                      <div className="case-chat-row-info">
                        <div className="case-chat-row-title">
                          <strong>{ownRequest.state === 'granted' && data.owner?.name ? data.owner.name : 'Cliente del caso'}</strong>
                          <span className={`case-ed-status-pill ${ownRequest.state === 'granted' ? 'is-engaged' : 'is-review'}`}>
                            <span className="dot" />
                            {ownRequest.state === 'granted' ? 'Acceso completo al expediente' : 'Chat directo activo'}
                          </span>
                        </div>
                        <p className="case-chat-row-note">
                          {ownRequest.state === 'granted'
                            ? 'Puedes conversar, revisar documentos y enviar tu propuesta formal.'
                            : 'Puedes conversar ahora mismo y pedirle al cliente acceso al expediente privado si necesitas más soportes.'}
                        </p>
                      </div>
                    </div>
                    <div className="case-chat-row-actions">
                      <button
                        type="button"
                        className="button button-burgundy small"
                        onClick={() => props.onChat?.(id, session.user.id)}
                      >
                        <MessageCircle size={15} />
                        Abrir conversación
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <Empty
                  title="El primer encuentro está por llegar"
                  text="Muestra interés en este caso o acepta una invitación para abrir la conversación directa con el cliente."
                />
              )}
            </section>
          )}

          {/* 10. Progress Tab */}
          {tab === 'progress' && (
            <div className="case-detail-grid">
              <section className="case-panel">
                <h2 className="case-panel-title">El camino hasta aquí</h2>
                <p className="microcopy">
                  Son actualizaciones registradas por los participantes. Una presentación debe acompañarse de su comprobante en Documentos.
                </p>
                <ol className="timeline">
                  {data.events.map((e: Row) => (
                    <li key={e.id}>
                      <span className="timeline-dot" />
                      <time>{date(e.created_at)}</time>
                      <h3>{e.title}</h3>
                      {e.detail && <p className="preserve">{e.detail}</p>}
                    </li>
                  ))}
                </ol>
                {selectedLawyer && c.status === 'engaged' && (
                  <button
                    type="button"
                    className="button outline"
                    onClick={() => setModal('event')}
                  >
                    <Plus size={16} /> Registrar actualización
                  </button>
                )}
              </section>

              <aside className="case-detail-aside-col">
                <section className="case-aside-card">
                  <h3 className="aside-card-title">Un cierre claro también importa</h3>
                  <p className="aside-card-desc">
                    Cuando termine el acompañamiento, el cliente puede cerrar el espacio y compartir su experiencia.
                  </p>
                  {owner && c.status === 'engaged' && (
                    <button
                      type="button"
                      className="button outline"
                      onClick={() => setModal('close')}
                    >
                      Cerrar acompañamiento
                    </button>
                  )}
                  {owner && c.status === 'closed' && !data.reviews.length && (
                    <button
                      type="button"
                      className="button button-burgundy"
                      onClick={() => setModal('review')}
                    >
                      <Star size={16} /> Valorar mi experiencia
                    </button>
                  )}
                  {data.reviews?.map((r: Row, i: number) => (
                    <div className="review-box" key={i}>
                      <b>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</b>
                      <p>{r.comment}</p>
                    </div>
                  ))}
                </section>
              </aside>
            </div>
          )}
        </>
      )}

      {/* Legal Area Selection Modal (Identical to Intake popup area panel) */}
      {showAreaPanel && (
        <div className="area-panel-backdrop" onClick={() => setShowAreaPanel(false)}>
          <div
            className="area-panel-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="area-panel-title"
          >
            <div className="area-panel-header">
              <div>
                <span className="provisional-tag">ÁREA LEGAL</span>
                <h2 id="area-panel-title" className="area-panel-title">
                  Seleccionar área legal
                </h2>
                <p className="area-panel-subtitle">
                  Elige la especialidad que mejor describa tu caso. Si tienes dudas, puedes seleccionar &quot;No estoy seguro&quot; al final.
                </p>
              </div>
              <button
                type="button"
                className="close-panel-btn"
                onClick={() => setShowAreaPanel(false)}
                aria-label="Cerrar panel"
              >
                <X size={18} />
              </button>
            </div>

            <div className="area-panel-grid">
              {CATEGORY_ORDER.map((catKey) => {
                const catItem = INTAKE_CATEGORIES[catKey];
                const isSelected = catInfo.key === catKey;
                const isNoSeguro = catKey === 'no_seguro';

                return (
                  <button
                    key={catKey}
                    type="button"
                    className={`area-panel-card ${isSelected ? 'selected' : ''} ${
                      isNoSeguro ? 'card-no-seguro' : ''
                    }`}
                    onClick={async () => {
                      setShowAreaPanel(false);
                      await run(async () => {
                        await api('cases/' + id, 'PATCH', { category: catItem.label });
                        await refresh();
                        onNotice('Área legal actualizada a ' + catItem.label);
                      });
                    }}
                  >
                    <div className="area-card-top">
                      <span className="area-card-label">{catItem.label}</span>
                      {isSelected ? (
                        <span className="area-check-badge">
                          <Check size={13} strokeWidth={3} />
                        </span>
                      ) : (
                        <span className="area-radio-dot" />
                      )}
                    </div>
                    <p className="area-card-desc">{catItem.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 11. Modal Dialogs styled in Burgundy & Cream Design */}
      {modal && (
        <Modal
          title={
            {
              edit: 'Ajustemos los detalles',
              'edit-ai': 'Revisa la sugerencia antes de guardar',
              publish: 'Una última mirada antes de compartir',
              access: 'Cuéntale cómo puedes ayudar',
              grant: 'Compartir el expediente',
              revoke: 'Retirar acceso',
              proposal: 'Una propuesta clara desde el principio',
              accept: '¿Avanzamos con esta propuesta?',
              ai: 'Organicemos tu información',
              event: 'Una novedad para tu cliente',
              close: 'Cerrar este acompañamiento',
              review: '¿Cómo fue tu experiencia?',
              professional: 'Conoce al profesional',
              'delete-file': 'Eliminar documento',
              'delete-case': 'Eliminar este borrador'
            }[modal] || ''
          }
          onClose={() => setModal('')}
        >
          {(modal === 'edit' || modal === 'edit-ai') && (
            <CaseForm
              initial={modal === 'edit-ai' ? selected || c : c}
              busy={busy}
              onSave={(p) =>
                run(async () => {
                  await api('cases/' + id, 'PATCH', p);
                  await refresh();
                  setModal('');
                  setSelected(null);
                  onNotice('Cambios guardados.');
                })
              }
            />
          )}

          {modal === 'preview-file' && selected && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await api('documents/' + selected.id, 'PATCH', {
                    preview_shared: !selected.preview_shared,
                    reviewed: true
                  });
                  await refresh();
                  setModal('');
                  onNotice(
                    selected.preview_shared
                      ? 'Vista previa retirada.'
                      : 'Copia disponible para profesionales verificados mientras el caso esté publicado.'
                  );
                });
              }}
            >
              <h3>{selected.preview_shared ? 'Retirar vista previa' : 'Compartir una copia revisada'}</h3>
              <p>{selected.name}</p>
              <p className="microcopy">
                Comparte únicamente una copia sin nombres, firmas, identificaciones ni datos sensibles, incluido el nombre del archivo. MatchJurídico no anonimiza este documento automáticamente. Los profesionales verificados podrán descargarlo sin pedir acceso mientras tu caso esté publicado.
              </p>
              <label className="checkbox-line">
                <input type="checkbox" required />
                <span>
                  {selected.preview_shared
                    ? 'Quiero retirar esta copia de la vista previa.'
                    : 'Revisé el contenido y el nombre del archivo y autorizo compartir esta copia.'}
                </span>
              </label>
              <button type="submit" className="button button-burgundy" disabled={busy}>
                {selected.preview_shared ? 'Retirar copia' : 'Compartir copia'}
              </button>
            </form>
          )}

          {modal === 'publish' && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                const summary = String(new FormData(e.currentTarget).get('public_summary') || '');
                void run(async () => {
                  await api('cases/' + id, 'PATCH', { public_summary: summary });
                  await action('publish', { reviewed: true });
                  onNotice('Recibimos tu caso. Aparecerá para los abogados cuando aprobemos su publicación.');
                });
              }}
            >
              <p>
                Revisaremos esta presentación antes de mostrarla a los profesionales. Aprobar la publicación no evalúa la viabilidad jurídica.
              </p>
              <div className="publish-modal-preview-box">
                <strong className="preview-case-title">{c.title}</strong>
                <p className="preview-case-meta">{c.city} · {c.category}</p>
                <Field
                  label="Resumen para los abogados"
                  hint="Cuenta brevemente qué buscas, sin nombres ni datos que identifiquen a las personas."
                >
                  <textarea
                    name="public_summary"
                    required
                    minLength={30}
                    maxLength={2000}
                    rows={5}
                    defaultValue={c.public_summary}
                    placeholder="Lo que ocurrió y el acompañamiento que necesitas…"
                    className="publish-textarea"
                  />
                </Field>
              </div>
              <label className="checkbox-line">
                <input type="checkbox" required />
                <span>
                  Revisé el título, la ciudad y el resumen. No contienen datos que no quiera compartir ni identifican a personas involucradas.
                </span>
              </label>
              <p className="microcopy">
                Los documentos seguirán privados hasta que autorices cada acceso.
              </p>
              <button type="submit" className="button button-burgundy" disabled={busy}>
                Enviar a revisión <ArrowRight size={16} />
              </button>
            </form>
          )}

          {modal === 'access' && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() =>
                  action('access', {
                    note: new FormData(e.currentTarget).get('note'),
                    conflict_checked: true
                  })
                );
              }}
            >
              <Field label="Tu primera aproximación">
                <textarea
                  name="note"
                  minLength={20}
                  maxLength={1000}
                  required
                  rows={5}
                  placeholder="Qué experiencia tienes en este tipo de asunto y qué necesitarías revisar."
                />
              </Field>
              <label className="checkbox-line">
                <input type="checkbox" required />
                <span>
                  No identifico un conflicto con la información disponible. Verificaré las identidades y posibles conflictos antes de asesorar o asumir el caso.
                </span>
              </label>
              <button type="submit" className="button button-burgundy" disabled={busy}>
                Solicitar acceso <ArrowRight size={16} />
              </button>
            </form>
          )}

          {modal === 'grant' && (
            <div className="grant-access-modal-box">
              <p>
                Autorizarás a <b>{name(selected!.lawyer_id)}</b> a leer el relato privado y descargar los documentos de este caso, incluidos los que agregues después.
              </p>
              <p className="microcopy">
                Podrás retirar el acceso desde aquí. Los archivos que ya haya descargado no pueden recuperarse.
              </p>
              <button
                type="button"
                className="button button-burgundy"
                disabled={busy}
                onClick={() =>
                  run(() =>
                    action('access', { lawyer_id: selected!.lawyer_id, state: 'granted' }, 'PATCH')
                  )
                }
              >
                Autorizar acceso
              </button>
            </div>
          )}

          {modal === 'revoke' && (
            <div className="revoke-access-modal-box">
              <p>
                El profesional dejará de acceder al expediente y a nuevas conversaciones. Esto no revoca un poder ni termina por sí solo un encargo acordado.
              </p>
              <button
                type="button"
                className="button danger-bg"
                disabled={busy}
                onClick={() =>
                  run(() =>
                    action('access', { lawyer_id: selected!.lawyer_id, state: 'revoked' }, 'PATCH')
                  )
                }
              >
                Retirar acceso
              </button>
            </div>
          )}

          {modal === 'proposal' && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void run(() =>
                  action('proposals', {
                    ...Object.fromEntries(f),
                    amount: Number(f.get('amount')),
                    days: Number(f.get('days'))
                  })
                );
              }}
            >
              <Field label="Alcance y entregables">
                <textarea name="scope" minLength={30} maxLength={4000} required rows={4} />
              </Field>
              <Field label="Qué no incluye">
                <textarea name="exclusions" required minLength={5} maxLength={2000} rows={3} />
              </Field>
              <div className="form-grid">
                <Field label="Honorarios en COP">
                  <input name="amount" type="number" min={0} max={1000000000} step={1} required />
                </Field>
                <Field label="Días de trabajo estimados">
                  <input name="days" type="number" min={1} max={365} step={1} required />
                </Field>
              </div>
              <Field label="Forma de pago y condiciones">
                <textarea
                  name="payment_terms"
                  minLength={5}
                  maxLength={1000}
                  required
                  placeholder="Incluye impuestos aplicables, anticipos y gastos adicionales si los hay."
                />
              </Field>
              <p className="microcopy">
                La propuesta quedará registrada. Una nueva versión reemplaza a la anterior pendiente y conserva su historial. No prometas resultados judiciales.
              </p>
              <button type="submit" className="button button-burgundy" disabled={busy}>
                Enviar propuesta <ArrowRight size={16} />
              </button>
            </form>
          )}

          {modal === 'accept' && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => action('accept', { proposal_id: selected!.id, understood: true }));
              }}
            >
              <div className="notice-panel">
                <strong>{name(selected!.lawyer_id)}</strong>
                <p>{money(selected!.amount)}</p>
                <p>{selected!.scope}</p>
              </div>
              <p>
                Las demás propuestas quedarán cerradas y se retirará el acceso de los otros profesionales. El precio y el alcance quedan registrados.
              </p>
              <label className="checkbox-line">
                <input type="checkbox" required />
                <span>
                  Entiendo que debo confirmar el encargo con el abogado y otorgar el poder que corresponda. Elegir una propuesta no presenta documentos ni realiza un pago.
                </span>
              </label>
              <button type="submit" className="button button-burgundy" disabled={busy}>
                Elegir y continuar <ArrowRight size={16} />
              </button>
            </form>
          )}

          {modal === 'ai' && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await action('organize', { consent: true });
                  onNotice('Estamos preparando una sugerencia. Puedes seguir usando tu espacio.');
                });
              }}
            >
              <p>
                Se enviará a OpenAI el relato privado y el texto extraído de los documentos disponibles. La IA propondrá una categoría, hechos, preguntas y un resumen. Nada se publicará automáticamente.
              </p>
              <p className="microcopy">
                Solo se incluyen archivos que ya terminaron de prepararse. Si alguno sigue pendiente, podrás volver a intentarlo después.
              </p>
              <label className="checkbox-line">
                <input type="checkbox" required />
                <span>Autorizo este procesamiento de la información y revisaré la sugerencia antes de usarla.</span>
              </label>
              <button type="submit" className="button button-burgundy" disabled={busy}>
                <Sparkles size={16} /> Preparar sugerencia
              </button>
            </form>
          )}

          {modal === 'event' && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => action('events', Object.fromEntries(new FormData(e.currentTarget))));
              }}
            >
              <Field label="Qué ha avanzado">
                <select name="title">
                  {['Encargo confirmado', 'Revisión en curso', 'Documentos ajustados', 'Actuación presentada', 'Novedad del proceso'].map((e) => (
                    <option key={e}>{e}</option>
                  ))}
                </select>
              </Field>
              <Field label="Detalle para el cliente">
                <textarea
                  name="detail"
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  placeholder="Describe la novedad. Si hubo radicación, incluye autoridad, fecha y número, y adjunta el comprobante en Documentos."
                />
              </Field>
              <button type="submit" className="button button-burgundy" disabled={busy}>
                Registrar actualización
              </button>
            </form>
          )}

          {modal === 'close' && (
            <div className="close-case-modal-box">
              <p>
                El espacio pasará a cerrado. Podrás consultar lo registrado y valorar la experiencia. Confirma previamente con el abogado el estado del encargo y cualquier obligación pendiente.
              </p>
              <button
                type="button"
                className="button outline"
                disabled={busy}
                onClick={() => run(() => action('close'))}
              >
                Cerrar acompañamiento
              </button>
            </div>
          )}

          {modal === 'review' && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void run(() =>
                  action('reviews', {
                    rating: Number(f.get('rating')),
                    comment: f.get('comment')
                  })
                );
              }}
            >
              <Field label="Tu valoración">
                <select name="rating">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} de 5
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Qué destacarías"
                hint="El comentario será visible en el perfil. No incluyas datos del expediente ni nombres de terceros."
              >
                <textarea name="comment" required minLength={10} maxLength={1000} />
              </Field>
              <button type="submit" className="button button-burgundy" disabled={busy}>
                Publicar valoración
              </button>
            </form>
          )}

          {modal === 'professional' && professional && (
            <div className="professional-profile-modal-box">
              <div className="professional-modal-header">
                <span className="avatar-circle large">{professional.profile.name.slice(0, 1)}</span>
                <div>
                  <h3>{professional.profile.name}</h3>
                  <p>{professional.profile.city}</p>
                  <span className="case-pill status-pill">
                    <ShieldCheck size={14} />
                    {statusLabels[professional.profile.verification]}
                  </span>
                </div>
              </div>
              <p>{professional.profile.bio || 'Este profesional todavía no ha agregado una presentación.'}</p>
              <div className="professional-specialties-row">
                {professional.profile.specialties.map((s: string) => (
                  <span className="case-pill category-pill" key={s}>
                    {s}
                  </span>
                ))}
              </div>
              <p className="microcopy">
                Verificación de habilitación
                {professional.profile.verified_at
                  ? ' revisada el ' + date(professional.profile.verified_at)
                  : ' pendiente'}
                . No es una certificación de especialidad ni una garantía de resultados.
              </p>
              <h3>Experiencias de clientes</h3>
              {professional.reviews.length ? (
                professional.reviews.map((r: Row, i: number) => (
                  <div className="review-box" key={i}>
                    <b>{r.rating} / 5</b>
                    <p>{r.comment}</p>
                  </div>
                ))
              ) : (
                <p className="muted-notice">
                  Todavía no hay valoraciones. Solo pueden valorar clientes que hayan cerrado un acompañamiento en la plataforma.
                </p>
              )}
            </div>
          )}

          {modal === 'delete-file' && (
            <div className="delete-modal-box">
              <p>
                Se eliminará <b>{selected!.name}</b> del expediente. Esta acción no elimina copias descargadas anteriormente.
              </p>
              <button
                type="button"
                className="button danger-bg"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api('documents/' + selected!.id, 'DELETE');
                    await refresh();
                    setModal('');
                  })
                }
              >
                Eliminar documento
              </button>
            </div>
          )}

          {modal === 'delete-case' && (
            <div className="delete-modal-box">
              <p>Se eliminarán este borrador y sus archivos. Esta acción no se puede deshacer.</p>
              <button
                type="button"
                className="button danger-bg"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api('cases/' + id, 'DELETE');
                    setModal('');
                    props.onBack();
                  })
                }
              >
                Eliminar borrador
              </button>
            </div>
          )}
        </Modal>
      )}

      {showVerificationGuard && (
        <div
          className="lawyer-modal-backdrop"
          onClick={() => setShowVerificationGuard(false)}
        >
          <div
            className="lawyer-modal-content verification-guard-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="lawyer-modal-close"
              onClick={() => setShowVerificationGuard(false)}
            >
              <X size={20} />
            </button>

            <div className="guard-modal-icon">
              <ShieldCheck size={42} strokeWidth={1.8} />
            </div>

            <h3 className="guard-modal-title">Completa tu perfil para enviar propuestas</h3>
            <p className="guard-modal-desc">
              Antes de contactar clientes necesitamos validar tu información profesional.
            </p>

            <div className="guard-progress-box">
              <div className="guard-progress-header">
                <span>Tu progreso</span>
                <strong>{calculateProfileProgress(props.me?.profile)}%</strong>
              </div>
              <div className="guard-progress-track">
                <div
                  className="guard-progress-fill"
                  style={{ width: `${Math.max(12, calculateProfileProgress(props.me?.profile))}%` }}
                />
              </div>
            </div>

            <div className="guard-modal-actions">
              <button
                type="button"
                className="guard-btn-primary"
                onClick={() => {
                  try {
                    localStorage.setItem('lexmarket.returnToCaseId', id);
                  } catch {}
                  setShowVerificationGuard(false);
                  if (props.onGoToProfile) {
                    props.onGoToProfile(getFirstIncompleteStep(props.me?.profile));
                  }
                }}
              >
                Continuar mi perfil →
              </button>
              <button
                type="button"
                className="guard-btn-secondary"
                onClick={() => setShowVerificationGuard(false)}
              >
                Ahora no
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
