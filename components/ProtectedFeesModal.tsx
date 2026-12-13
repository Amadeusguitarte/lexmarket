'use client';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function ProtectedFeesModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const content = (
    <div
      className="editorial-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="protected-fees-modal-title"
      onClick={onClose}
    >
      <div
        className="editorial-modal-sheet protected-fees-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="editorial-modal-head">
          <div>
            <span className="invite-modal-kicker">TRANSPARENCIA Y SEGURIDAD</span>
            <h2 id="protected-fees-modal-title">Honorarios protegidos en MatchJurídico</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar ventana"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>

        <div className="editorial-modal-body">
          <p className="invite-modal-subtitle" style={{ marginBottom: 20 }}>
            Un modelo transparente para acordar honorarios, resguardar fondos y avanzar por etapas
            de forma justa para cliente y abogado.
          </p>

          <div className="fees-modal-steps">
            <div className="fees-modal-step">
              <div className="step-num-badge">01</div>
              <div>
                <strong>Acuerdo de condiciones</strong>
                <p>
                  Cliente y abogado establecen el valor total, las etapas del proceso y los
                  entregables correspondientes antes de iniciar.
                </p>
              </div>
            </div>

            <div className="fees-modal-step">
              <div className="step-num-badge">02</div>
              <div>
                <strong>Pago en custodia protegida</strong>
                <p>
                  El cliente realiza el pago a través de la plataforma. Los fondos permanecen
                  protegidos y no se transfieren de inmediato.
                </p>
              </div>
            </div>

            <div className="fees-modal-step">
              <div className="step-num-badge">03</div>
              <div>
                <strong>Seguimiento de avances</strong>
                <p>
                  El profesional registra las actuaciones, escritos o gestiones pactadas dentro del
                  espacio privado del caso.
                </p>
              </div>
            </div>

            <div className="fees-modal-step">
              <div className="step-num-badge">04</div>
              <div>
                <strong>Liberación gradual por etapas</strong>
                <p>
                  A medida que se verifica el cumplimiento de cada hito acordado, los fondos
                  correspondientes se liberan al abogado.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="editorial-modal-footer">
          <button type="button" className="button small" onClick={onClose}>
            Entendido
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
}
