'use client';
import { CheckCircle2, ArrowRight, ShieldCheck, Bell, MessageSquare, Plus } from 'lucide-react';

interface SuccessStepProps {
  onGoToDashboard: () => void;
  onPublishAnother: () => void;
  caseTitle?: string;
}

export default function SuccessStep({
  onGoToDashboard,
  onPublishAnother,
  caseTitle
}: SuccessStepProps) {
  return (
    <div className="intake-step success-step">
      <div className="success-badge-icon">
        <CheckCircle2 size={46} className="success-check" />
      </div>

      <div className="step-header success-header">
        <span className="eyebrow centered-eyebrow">
          <ShieldCheck size={14} /> ENVÍO CONFIRMADO
        </span>
        <h1 className="editorial-headline">Tu caso está en revisión.</h1>
        <p className="step-sub success-sub">
          {caseTitle ? `Hemos registrado “${caseTitle}” de forma protegida.` : 'Consulta el estado en Mis casos.'}
        </p>
      </div>

      {/* 3 Clear Next Steps */}
      <div className="next-steps-timeline">
        <div className="next-step-row">
          <div className="step-number-circle">1</div>
          <div className="step-row-body">
            <h4>Abogados verificados revisarán el resumen</h4>
            <p>
              Una vez aprobado, el resumen estará disponible para los abogados verificados.
            </p>
          </div>
        </div>

        <div className="next-step-row">
          <div className="step-number-circle">2</div>
          <div className="step-row-body">
            <h4>Recibirás una notificación cuando alguien muestre interés</h4>
            <p>
              Consulta las solicitudes y propuestas en Mis casos. Dar acceso al expediente no implica contratar al abogado.
            </p>
          </div>
        </div>

        <div className="next-step-row">
          <div className="step-number-circle">3</div>
          <div className="step-row-body">
            <h4>Tú decides con quién hablar, qué compartir y cuándo abrir tu expediente</h4>
            <p>
              Ningún documento ni dato personal se revela automáticamente. Tú apruebas cada acceso uno por uno y puedes revocarlo en cualquier momento.
            </p>
          </div>
        </div>
      </div>

      {/* Next Actions */}
      <div className="success-actions-container">
        <button type="button" className="button large-cta" onClick={onGoToDashboard}>
          Ir a mi panel <ArrowRight size={18} />
        </button>

        <button type="button" className="text-button publish-another-btn" onClick={onPublishAnother}>
          Cerrar
        </button>
      </div>
    </div>
  );
}
