'use client';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, FolderPlus, Send, ShieldCheck, X } from 'lucide-react';
import type { LawyerData } from './LawyerCard';
import type { Row } from './Forms';

export default function InviteModal({
  lawyer,
  cases,
  loadingCases,
  onClose,
  onSendInvite,
  onCreateCase,
}: {
  lawyer: LawyerData;
  cases: Row[];
  loadingCases: boolean;
  onClose: () => void;
  onSendInvite: (caseId: string, lawyerId: string) => Promise<void>;
  onCreateCase: () => void;
}) {
  const publishedCases = cases.filter((c) => c.status === 'published');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    publishedCases.length === 1 ? publishedCases[0].id : ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (publishedCases.length === 1) {
      setSelectedCaseId(publishedCases[0].id);
    }
  }, [cases]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  async function handleSubmit() {
    if (!selectedCaseId) return;
    setSubmitting(true);
    setError('');
    try {
      await onSendInvite(selectedCaseId, lawyer.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar la invitación.');
      setSubmitting(false);
    }
  }

  const initials = (lawyer.name || 'A')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const content = (
    <div
      className="editorial-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="editorial-modal-sheet invite-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="editorial-modal-head">
          <div className="invite-modal-lawyer-row">
            <div className="invite-modal-avatar" aria-hidden="true">
              {lawyer.avatar_url ? (
                <img src={lawyer.avatar_url} alt={lawyer.name} />
              ) : (
                <span>{initials || 'A'}</span>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <span className="invite-modal-kicker">INVITACIÓN DIRECTA</span>
              <h2 id="invite-modal-title">Invitar a {lawyer.name}</h2>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar ventana"
            onClick={() => !submitting && onClose()}
          >
            <X size={19} />
          </button>
        </div>

        <div className="editorial-modal-body">
          {loadingCases ? (
            <div className="invite-case-skeleton" aria-label="Cargando tus casos">
              <div className="admin-skel-bar" style={{ width: '48%', height: 14 }} />
              <div className="admin-skel-bar" style={{ width: '68%', height: 11, marginTop: 8 }} />
            </div>
          ) : cases.length === 0 ? (
            <div className="invite-empty-state">
              <div className="empty-icon">
                <FolderPlus size={28} />
              </div>
              <h3>Aún no tienes un caso publicado</h3>
              <p>
                Para invitar a {lawyer.name}, primero crea tu caso. Podrás compartir el resumen sin
                revelar tus documentos hasta que lo autorices.
              </p>
              <div className="invite-actions">
                <button
                  type="button"
                  className="button outline"
                  onClick={onClose}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    onClose();
                    onCreateCase();
                  }}
                >
                  Crear mi caso
                </button>
              </div>
            </div>
          ) : (
            <div className="invite-content">
              <p className="invite-modal-subtitle">
                {cases.length === 1
                  ? `Selecciona tu caso para notificar a ${lawyer.name} y pedirle que evalúe si puede ayudarte:`
                  : `Elige a cuál de tus casos deseas invitar a ${lawyer.name}:`}
              </p>

              <div className="invite-case-list">
                {cases.map((c) => {
                  const isPublished = c.status === 'published';
                  const isSelected = selectedCaseId === c.id;
                  const statusText =
                    c.status === 'published'
                      ? 'Publicado'
                      : c.status === 'review'
                      ? 'En revisión'
                      : c.status === 'engaged'
                      ? 'En curso'
                      : 'Borrador';
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={!isPublished}
                      className={`invite-case-item ${isSelected ? 'selected' : ''}`}
                      style={!isPublished ? { opacity: 0.58, cursor: 'not-allowed' } : undefined}
                      onClick={() => isPublished && setSelectedCaseId(c.id)}
                    >
                      <div className="case-item-info">
                        <strong>{c.title}</strong>
                        <span>
                          {c.category} · {c.city || 'Colombia'} · {statusText}
                        </span>
                      </div>
                      <div className="case-item-check" aria-hidden="true">
                        {isSelected && <Check size={14} strokeWidth={2.5} />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {publishedCases.length === 0 && (
                <p className="invite-modal-hint">
                  Para invitar a {lawyer.name}, tu caso debe estar aprobado y publicado. Si acaba
                  de entrar en revisión, podrás invitarlo en cuanto quede activo.
                </p>
              )}

              <div className="invite-privacy-note">
                <ShieldCheck size={16} />
                <span>
                  Solo compartiremos el resumen público de tu caso. Tus documentos e identidad
                  permanecen privados hasta que autorices el acceso.
                </span>
              </div>

              {error && <div className="notice-panel error">{error}</div>}
            </div>
          )}
        </div>

        {!loadingCases && cases.length > 0 && (
          <div className="editorial-modal-footer">
            <button
              type="button"
              className="button outline small"
              disabled={submitting}
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="button small"
              disabled={!selectedCaseId || submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting ? 'Enviando invitación…' : 'Enviar invitación'}
              <Send size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
}
