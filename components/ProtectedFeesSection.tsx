'use client';
import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import ProtectedFeesModal from './ProtectedFeesModal';

export default function ProtectedFeesSection() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <section className="protected-fees-section wrap" aria-label="Honorarios protegidos">
      <div className="protected-fees-grid">
        {/* Left Column: Visual Asset with Floating Coin */}
        <div className="protected-fees-visual-wrapper">
          <div className="protected-fees-canvas">
            <img
              src="/Honorarios/honorarios-base.png?v=3"
              alt="Pedestales de piedra y cápsula translúcida de honorarios protegidos"
              className="fees-img-base"
            />
            <img
              src="/Honorarios/honorarios-coin.png?v=3"
              alt="Moneda dorada flotante"
              className="fees-img-coin floating-coin"
            />
          </div>
        </div>

        {/* Right Column: Copy and Editorial Steps */}
        <div className="protected-fees-content">
          <span className="fees-eyebrow">ACUERDOS CLAROS DESDE EL INICIO</span>
          <h2 className="fees-headline">
            <span className="fees-line">Honorarios claros</span>
            <span className="fees-line">en cada etapa.</span>
          </h2>
          <p className="fees-description">
            Antes de empezar, cada propuesta deja por escrito el alcance, lo que no incluye, los plazos y la forma de pago para que avances sin sorpresas.
          </p>

          <div className="fees-editorial-steps">
            <div className="fees-step-row">
              <span className="fees-step-num">01</span>
              <span className="fees-step-label">Acuerdan alcance y honorarios</span>
            </div>

            <div className="fees-step-row">
              <span className="fees-step-num">02</span>
              <span className="fees-step-label">Condiciones claras por escrito</span>
            </div>

            <div className="fees-step-row">
              <span className="fees-step-num">03</span>
              <span className="fees-step-label">Seguimiento por etapas del caso</span>
            </div>
          </div>

          <div className="fees-cta-wrapper">
            <a
              href="/como-funciona"
              className="fees-cta-link"
            >
              Conoce cómo funciona <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

