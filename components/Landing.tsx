'use client';
import React, { useState, useEffect } from 'react';
import { ArrowRight, Check, FileText, FolderOpen, HeartHandshake, Laptop, ListFilter, LockKeyhole, MessageCircle, Paperclip, Plus, Scale, ShieldCheck, Sparkles, Users } from 'lucide-react';
import LawyerFeaturedSection from './LawyerFeaturedSection';
import ProtectedFeesSection from './ProtectedFeesSection';
import HowItWorksSection from './HowItWorksSection';
import PrivacySection from './PrivacySection';
import type { LawyerData } from './LawyerCard';


import PublicHeaderWrapper from './PublicHeader';

export function Brand(){return <span className="brand">Match<span>Jurídico</span><span className="brand-dot">.</span></span>;}

export default function Landing({

  onStart,
  onLawyer,
  onLogin,
  onRegister,
  onInfo,
  onInviteLawyer,
}:{
  onStart:()=>void;
  onLawyer:()=>void;
  onLogin:()=>void;
  onRegister?:()=>void;
  onInfo:(s:string)=>void;
  onInviteLawyer?:(lawyer:LawyerData)=>void;
}) {
 const [example,setExample]=useState('Una tutela');
 const examples:Record<string,string>={'Una tutela':'Revisar y presentar mi tutela','Un asunto laboral':'Revisar una reclamación laboral','Una reclamación':'Dar el siguiente paso con mi reclamación','Un contrato':'Revisar y ajustar un contrato'};

 useEffect(() => {
  const keys = Object.keys(examples);
  let i = 0;
  const interval = setInterval(() => {
   i = (i + 1) % keys.length;
   setExample(keys[i]);
  }, 3000);
  return () => clearInterval(interval);
 }, []);

 return <div className="landing">
  <PublicHeaderWrapper onLogin={onLogin} onRegister={onRegister || onStart}>
   <div className="public-header wrap">
    <a href="/" aria-label="MatchJurídico inicio"><Brand/></a>
    <nav aria-label="Principal"><a href="/abogados">Explorar Abogados</a><a href="/como-funciona">Cómo funciona</a><a href="/para-abogados">Para abogados</a><a href="#preguntas">Preguntas</a></nav>
    <div className="public-header-actions">
     <button type="button" className="public-login-link" onClick={onLogin}>Iniciar sesión</button>
     <button type="button" className="button small public-register-btn" onClick={onRegister || onStart}>Registrarse</button>
    </div>
   </div>
  </PublicHeaderWrapper>
  <main>
   <section className="hero wrap">
     {/* Background Line Art Images - placed at hero level to bleed off viewport */}
     <img src="/hero/bg-drawing-1.png?v=2" className="bg-drawing-1" alt="" />
     <img src="/hero/bg-drawing-2.png?v=2" className="bg-drawing-2" alt="" />

     <div className="hero-copy">
      <div className="eyebrow"><span className="tiny-dot"/> Un buen comienzo para lo que sigue</div>
      <h1>Dale a tu caso<br/>el <em>siguiente paso.</em></h1>
      <p className="hero-description">Encuentra al abogado que lo revise contigo y te acompañe a llevarlo adelante.</p>
      <div className="hero-actions">
       <button className="button" onClick={onStart}>Empezar mi caso <ArrowRight size={18}/></button>
       <a className="quiet-link" href="#como-funciona">Conoce cómo funciona <span>↗</span></a>
      </div>
      <div className="hero-note"><LockKeyhole size={15}/> Tú decides con quién compartir tus documentos.</div>
     </div>
     
     <div className="hero-visual-stage">
     <div className="hero-visual" aria-label="Ejemplo ilustrativo de un espacio de caso">
      {/* Left Back Layer: Expediente folder image */}
      <img src="/hero/hero-expediente.png?v=3" className="hero-img layer-expediente" alt="Expediente legal" />

      {/* Right Back Layer: Acción de Tutela document image */}
      <img src="/hero/hero-tutela.png?v=3" className="hero-img layer-tutela" alt="Acción de Tutela" />

      {/* Front Layer: Tu caso card image with dynamic overlay */}
      <div className="layer-tu-caso-wrapper">
       <img src="/hero/hero-tu-caso.png?v=3" className="hero-img layer-tu-caso" alt="Tu caso" />
       <div className="tu-caso-overlay">
        <div className="card-top-row">
         <span className="overline" style={{marginBottom:0}}>ASÍ PODRÍA VERSE TU CASO</span>
         <span className="badge-progress">En progreso</span>
        </div>
        <h2>{examples[example]}</h2>
        <p>Todo en un solo lugar, para avanzar con claridad.</p>

        <div className="card-item-row">
         <div className="card-item-icon"><FileText size={18}/></div>
         <div className="card-item-info">
          <b>Lo que has preparado</b>
          <span>Escritos, actas o documentos</span>
         </div>
         <div className="row-right-icons">
          <ListFilter size={15} style={{color:'var(--muted)'}}/>
          <div className="check-badge"><Check size={13}/></div>
         </div>
        </div>

        <div className="card-item-row">
         <div className="card-item-icon"><MessageCircle size={18}/></div>
         <div className="card-item-info">
          <b>El acompañamiento que buscas</b>
          <span>Revisión, ajustes o representación</span>
         </div>
        </div>

        <div className="card-item-row">
         <div className="card-item-icon"><Users size={18}/></div>
         <div className="card-item-info">
          <b>Conecta con abogados</b>
          <span>Perfiles verificados en Colombia</span>
         </div>
         <div className="row-right-icons">
          <div className="avatar-group">
           <span className="avatar-thumb">LR</span>
           <span className="avatar-thumb two">MA</span>
          </div>
          <div className="check-badge"><Check size={13}/></div>
         </div>
        </div>
       </div>
      </div>

     {/* Floating Pills around the visual */}
     <div className="floating-pill fp-top-left">
      <Users size={16} style={{color:'var(--purple)'}}/>
      <div>
       <b>Personas reales.</b>
       <span>Soluciones reales.</span>
      </div>
     </div>

     <div className="floating-pill fp-bottom-left">
       <ShieldCheck size={16} style={{color:'#387250'}}/>
       <span>Compartir con tranquilidad</span>
      </div>

      <div className="floating-pill fp-bottom-center">
       <LockKeyhole size={15} style={{color:'var(--purple)'}}/>
       <span>Tu información siempre protegida</span>
      </div>

      <div className="floating-pill fp-top-right">
       <Laptop size={15} style={{color:'var(--purple)'}}/>
       <span>Justicia también en digital</span>
      </div>
    </div>
    </div>
   </section>

   <section className="examples wrap" aria-label="Ejemplos de asuntos">
    <p>Hay muchas formas de empezar.</p>
    <div>
     {Object.keys(examples).map(e=>
      <button key={e} className={'example-pill '+(example===e?'active':'')} aria-pressed={example===e} onClick={()=>setExample(e)}>
       {e} <Plus size={14}/>
      </button>
     )}
    </div>
    <small>Y otros asuntos que necesiten una mirada profesional.</small>
   </section>

   <LawyerFeaturedSection
    onViewProfile={id => location.href = `/abogados/${id}`}
    onInvite={lawyer => onInviteLawyer ? onInviteLawyer(lawyer) : onStart()}
   />

   <ProtectedFeesSection />


    <HowItWorksSection onStart={onStart} />
   <PrivacySection onStart={onStart} />
   <section className="lawyer-banner wrap"><div><span className="overline">PARA ABOGADOS</span><h2>Tu próximo caso puede estar aquí.</h2><p>Explora asuntos de tu especialidad y propón cómo puedes acompañarlos con honorarios protegidos.</p></div><a href="/para-abogados" className="button light">Conoce cómo unirte <ArrowRight size={17}/></a></section>
   <section id="preguntas" className="faq wrap"><div><span className="overline">ANTES DE EMPEZAR</span><h2>Quizás te preguntes…</h2></div><div>{[
    ['¿Qué puedo compartir?','Una tutela, reclamación, demanda, contrato o cualquier asunto que quieras revisar con un abogado. Puedes adjuntar documentos y agregar notas o conversaciones que te hayan ayudado a prepararlo.'],
    ['¿Necesito tener todo terminado?','Puedes empezar con lo que tengas. Lo importante es explicar qué buscas y compartir el material que ayude a entender tu asunto. El profesional revisará contigo lo que haga falta.'],
    ['¿Qué verán los abogados?','Los profesionales verificados pueden explorar el resumen que apruebes. Para abrir tus documentos y conversar sobre el expediente, primero deberán solicitarte acceso.'],
    ['¿Publicar significa contratar?','Publicar no te obliga a elegir una propuesta. Cuando encuentres al profesional adecuado, deberán confirmar el encargo y, cuando corresponda, el poder antes de cualquier actuación.'],
    ['¿MatchJurídico presenta mi caso automáticamente?','La presentación corresponde al profesional que asuma la actuación, o a quien esté habilitado para hacerlo. La plataforma facilita el encuentro y el seguimiento.'],
   ].map(([q,a])=><details key={q}><summary>{q}<Plus size={18}/></summary><p>{a}</p></details>)}</div></section>
   <section className="final-cta wrap"><Sparkles size={24}/><h2>Lo que sigue, empieza con un paso.</h2><button className="button" onClick={onStart}>Empezar mi caso <ArrowRight size={17}/></button></section>
  </main><footer className="wrap"><Brand/><span>Hecho para avanzar con más tranquilidad.</span><div><a href="/privacidad">Privacidad</a><button onClick={()=>onInfo('terms')}>Términos del servicio</button><button onClick={()=>onInfo('help')}>Ayuda</button></div></footer>
 </div>;
}

