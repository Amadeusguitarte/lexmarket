'use client';
import { useState, useEffect } from 'react';
import { Check, FolderPlus, Send, X } from 'lucide-react';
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
  const publishedCases = cases.filter(c => c.status === 'published');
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

  return (
    <dialog open className="modal invite-modal" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-head">
        <h2>Invitar a {lawyer.name}</h2>
        <button className="icon-button" aria-label="Cerrar modal" onClick={onClose}>
          <X size={18} />
        </button>
      </div>

      {loadingCases ? (
        <div className="notice-panel">Cargando tus casos...</div>
      ) : cases.length === 0 ? (
        <div className="invite-empty-state">
          <div className="empty-icon"><FolderPlus size={30} /></div>
          <h3>Aún no tienes un caso publicado</h3>
          <p>Para invitar a {lawyer.name}, crea un caso primero. Podrás compartir el resumen y pedirle que revise tu asunto.</p>
          <div className="invite-actions">
            <button className="button" onClick={() => { onClose(); onCreateCase(); }}>
              Crear un caso
            </button>
            <button className="button outline" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="invite-content">
          <p className="muted">
            {cases.length === 1
              ? `¿Quieres invitar a ${lawyer.name} a revisar tu caso?`
              : `¿A qué caso quieres invitar a este abogado?`}
          </p>

          <div className="invite-case-list">
            {cases.map(c => {
              const isPublished = c.status === 'published';
              const isSelected = selectedCaseId === c.id;
              const statusText = c.status === 'published' ? 'Publicado' : c.status === 'review' ? 'En revisión' : c.status === 'engaged' ? 'En curso' : 'Borrador';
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
                    <span>{c.category} · {c.city || 'Colombia'} · {statusText}</span>
                  </div>
                  <div className="case-item-check">
                    {isSelected && <Check size={16} />}
                  </div>
                </button>
              );
            })}
          </div>
          {publishedCases.length === 0 && (
            <p className="muted" style={{ fontSize: '12.5px', marginTop: '10px' }}>
              Para invitar a {lawyer.name}, tu caso debe estar aprobado y publicado. Si acaba de entrar en revisión, podrás invitarlo en cuanto quede activo.
            </p>
          )}

          {error && <div className="notice-panel error">{error}</div>}

          <div className="invite-actions" style={{ marginTop: 24 }}>
            <button
              type="button"
              className="button"
              disabled={!selectedCaseId || submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting ? 'Enviando...' : 'Enviar invitación'}
              <Send size={16} />
            </button>
            <button type="button" className="button outline" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
