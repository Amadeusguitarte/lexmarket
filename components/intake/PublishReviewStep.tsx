'use client';
import { useState } from 'react';
import {
  Lock,
  Eye,
  Shield,
  Check,
  ArrowRight,
  ArrowLeft,
  FileText,
  MapPin,
  Tag,
  AlertCircle
} from 'lucide-react';
import type { CaseIntakeState } from './types';
import { INTAKE_CATEGORIES } from '@/lib/intake-engine';

interface PublishReviewStepProps {
  state: CaseIntakeState;
  onPublish: () => void;
  onSummaryChange?: (value: string) => void;
  onTitleChange?: (value: string) => void;
  onBackToEdit: () => void;
  onSaveAndExit: () => void;
  onUpdatePrivacy: (updates: Partial<CaseIntakeState['privacy']>) => void;
  busy?: boolean;
}

export default function PublishReviewStep({
  state,
  onPublish, onSummaryChange, onTitleChange,
  onBackToEdit,
  onSaveAndExit,
  onUpdatePrivacy,
  busy = false
}: PublishReviewStepProps) {
  const {
    extractedFacts,
    userOverriddenCategory,
    files,
    privateData,
    privacy,
    answers,
    title,
    city
  } = state;

  const [confirmed, setConfirmed] = useState(false);
  const activeCategory = userOverriddenCategory || extractedFacts.suggestedCategory;
  const categoryMeta = INTAKE_CATEGORIES[activeCategory] || INTAKE_CATEGORIES.otro;
  const effectiveCity = answers['city'] || city || extractedFacts.detectedCity || 'Colombia';

  return (
    <div className="intake-step publish-review-step">
      <div className="step-header">
        <span className="eyebrow">
          <span className="tiny-dot" /> PASO 5 · REVISIÓN FINAL Y PRIVACIDAD
        </span>
        <h1 className="editorial-headline">Revisa lo que vas a compartir.</h1>
        <p className="step-sub">
          Revisa exactamente qué podrán ver los abogados y qué seguirá siendo estrictamente privado en tu expediente.
        </p>
      </div>

      {/* Two Zones Comparison Grid */}
      <div className="privacy-zones-grid">
        {/* ZONE 1: LO QUE VERÁN LOS ABOGADOS */}
        <section className="zone-card public-zone">
          <div className="zone-badge-header">
            <span className="zone-indicator-badge public-badge">
              <Eye size={14} /> LO QUE VERÁN LOS ABOGADOS
            </span>
            <span className="anonymous-status">
              Vista previa
            </span>
          </div>

          <div className="zone-case-preview">
            <div className="preview-top-tags">
              <span className="preview-category-tag">{categoryMeta.label}</span>
              <span className="preview-location-tag">
                <MapPin size={12} /> {effectiveCity}
              </span>
            </div>

            <label className="public-field">Título público · de 8 a 110 caracteres
              <input value={title} disabled={busy} maxLength={110} onChange={e=>{setConfirmed(false); onTitleChange?.(e.target.value);}} />
            </label>
            <label className="public-field">Resumen público · mínimo 30 caracteres
              <textarea disabled={busy} rows={5} maxLength={1900} value={extractedFacts.summary} onChange={e=>{setConfirmed(false); onSummaryChange?.(e.target.value);}} />
            </label>
            {/* Files representation */}
            <div className="preview-docs-row">
              <FileText size={16} />
              <span>
                {files.length > 0
                  ? `${files.length} documento${files.length !== 1 ? 's' : ''} preparado${files.length !== 1 ? 's' : ''}`
                  : 'Sin documentos adjuntos'}
              </span>
              <span className="locked-content-pill">
                <Lock size={11} /> Contenido privado
              </span>
            </div>
          </div>
        </section>

        {/* ZONE 2: DATOS FUERA DEL ANUNCIO */}
        <section className="zone-card private-zone">
          <div className="zone-badge-header">
            <span className="zone-indicator-badge private-badge">
              <Lock size={14} /> DATOS FUERA DEL ANUNCIO
            </span>
            <span className="confidential-text">Fuera del anuncio</span>
          </div>

          <div className="private-items-list">
            <div className="private-item-row">
              <span className="item-label">
                <Lock size={13} /> Tu nombre:
              </span>
              <strong className="item-value">{privateData.fullName || 'No indicado'}</strong>
            </div>

            <div className="private-item-row">
              <span className="item-label">
                <Lock size={13} /> Correo:
              </span>
              <strong className="item-value">{privateData.email || 'No indicado'}</strong>
            </div>

            {privateData.phone && (
              <div className="private-item-row">
                <span className="item-label">
                  <Lock size={13} /> Teléfono:
                </span>
                <strong className="item-value">{privateData.phone}</strong>
              </div>
            )}

            {privateData.counterparties?.length > 0 && (
              <div className="private-item-row">
                <span className="item-label">
                  <Lock size={13} /> Contraparte:
                </span>
                <div className="item-value">
                  {privateData.counterparties
                    .map((c) => c.name || '(Por definir)')
                    .join(', ')}
                </div>
              </div>
            )}

            {files.length > 0 && (
              <div className="private-files-container">
                <span className="item-label">
                  <Lock size={13} /> Archivos privados del expediente:
                </span>
                <ul className="private-files-mini-list">
                  {files.map((f) => (
                    <li key={f.id} className="private-file-mini-item">
                      <Lock size={11} /> {f.file.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="privacy-controls-card">
        <h3 className="controls-headline">Antes de enviar a revisión</h3>
        <p>Cuando se apruebe el caso, los abogados verificados podrán solicitar acceso al expediente. Tú decides a quién autorizar. Dar acceso no implica aceptar una propuesta.</p>
        <label className="checkbox-setting-item">
          <input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} />
          Revisé el título y el resumen. Quité nombres, datos de contacto y otros detalles que puedan identificar a las partes.
        </label>
      </div>

      {/* Actions */}
      <div className="intake-step-nav">
        <div className="nav-left-cluster">
          <button type="button" className="text-button" onClick={onBackToEdit}>
            <ArrowLeft size={16} /> Volver y editar
          </button>
          <button
            type="button"
            className="text-button quiet-action"
            onClick={onSaveAndExit}
          >
            Guardar y salir
          </button>
        </div>

        <button
          type="button"
          className="button large-cta"
          onClick={onPublish}
          disabled={busy || !confirmed || title.trim().length < 8 || title.length > 110 || extractedFacts.summary.trim().length < 30 || extractedFacts.summary.length > 1900}
        >
          {busy ? 'Enviando…' : 'Enviar a revisión'} <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
