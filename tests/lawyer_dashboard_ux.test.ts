import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
(globalThis as any).React = React;
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import {
  calculateProfileProgress,
  getFirstIncompleteStep,
  getPendingSteps,
  getLawyerProfileState,
} from '../lib/lawyer-profile';
import LawyerHomeDashboard from '../components/LawyerHomeDashboard';

test('lawyer profile progress and step calculation functions', () => {
  // Empty profile
  const p0 = { name: '', city: '' };
  assert.equal(calculateProfileProgress(p0), 0);
  assert.equal(getFirstIncompleteStep(p0), 1);
  assert.equal(getLawyerProfileState(p0), 'PROFILE_NOT_STARTED');
  const pending0 = getPendingSteps(p0);
  assert.equal(pending0.length, 5);

  // Profile with step 1 and step 2 complete
  const p2 = {
    name: 'Louis Arteaga',
    city: 'Bogotá',
    bio: 'Abogado especialista en derecho comercial y laboral.',
    experience_years: 6,
  };
  const prog2 = calculateProfileProgress(p2);
  assert.equal(prog2, 40);
  assert.equal(getFirstIncompleteStep(p2), 3);
  assert.equal(getLawyerProfileState(p2), 'PROFILE_IN_PROGRESS');
  const pending2 = getPendingSteps(p2);
  assert.equal(pending2.length, 3);
  assert.deepEqual(pending2.map(s => s.num), [3, 4, 5]);

  // Profile with all 5 steps complete (no Honorarios required) but verification pending
  const p5 = {
    name: 'Louis Arteaga',
    city: 'Bogotá',
    bio: 'Abogado especialista en derecho comercial y laboral con más de 10 años.',
    experience_years: 10,
    specialties: ['Derecho Civil', 'Derecho Comercial'],
    lawyer_card_number: '123456',
    lawyer_card_csj: 'CSJ-123456-COL',
    verification: 'pending',
  };
  assert.equal(calculateProfileProgress(p5), 100);
  assert.equal(getLawyerProfileState(p5), 'PROFILE_SUBMITTED');

  // Verified profile
  const pVerified = {
    ...p5,
    verification: 'verified',
  };
  assert.equal(calculateProfileProgress(pVerified), 100);
  assert.equal(getPendingSteps(pVerified).length, 0);
  assert.equal(getLawyerProfileState(pVerified), 'PROFILE_VERIFIED');
});

test('LawyerHomeDashboard renders compact profile banner without full wizard in Inicio', () => {
  const html = renderToStaticMarkup(
    React.createElement(LawyerHomeDashboard, {
      lawyerName: 'Louis Arteaga',
      avatarUrl: '',
      profile: {
        name: 'Louis Arteaga',
        city: 'Bogotá',
        bio: 'Especialista en derecho civil y comercial',
      },
      cases: [
        {
          id: 'case-101',
          title: 'Incumplimiento de contrato de arrendamiento',
          category: 'civil',
          subcategory: 'Arrendamientos',
          city: 'Bogotá',
          modality: 'Remoto',
          budget: '$800.000 – $1.200.000 COP',
          urgency: 'high',
          proposalsCount: 2,
          created_at: new Date().toISOString(),
        },
      ],
      unreadMessages: 2,
    })
  );
  const doc = new JSDOM(html).window.document;

  // Header should greet lawyer warmly
  assert.match(doc.querySelector('.dashboard-greeting-title')!.textContent!, /Louis/);
  assert.match(html, /Consulta las oportunidades de tu especialidad/);

  // Compact banner should be present
  assert.ok(doc.querySelector('.lawyer-profile-compact-banner'));
  assert.match(html, /Completa tu perfil profesional/);
  assert.match(html, /Continuar perfil/);

  // Wizard 6-step form MUST NOT be rendered in Inicio
  assert.equal(doc.querySelector('#lawyer-wizard-card'), null);
  assert.equal(doc.querySelector('.wizard-progress-track'), null);

  // Editorial cases list should be rendered
  assert.ok(doc.querySelector('.editorial-cases-list'));
  assert.match(html, /Incumplimiento de contrato de arrendamiento/);
  assert.match(html, /Bogotá · Remoto/);

  // Proposals section & Activity timeline & MatchAsistente
  assert.ok(doc.querySelector('.proposals-section'));
  assert.ok(doc.querySelector('.lawyer-dash-aside'));
  assert.ok(doc.querySelector('.match-assistant-card'));
  assert.ok(doc.querySelector('.assistant-card-input-row'));
  assert.ok(doc.querySelector('.assistant-card-input'));
  assert.ok(doc.querySelector('.assistant-card-submit-btn'));
});

test('LawyerHomeDashboard renders verified badge when lawyer is verified', () => {
  const html = renderToStaticMarkup(
    React.createElement(LawyerHomeDashboard, {
      lawyerName: 'Dra. María Casas',
      avatarUrl: 'https://example.com/maria.jpg',
      profile: {
        name: 'Dra. María Casas',
        city: 'Medellín',
        bio: 'Especialista en derecho laboral y seguridad social',
        specialties: ['Derecho Laboral'],
        consultation_fee: 200000,
        lawyer_card_number: '987654',
        verification: 'verified',
      },
      cases: [],
    })
  );

  // Verified badge should replace the completion banner
  assert.match(html, /Perfil verificado/);
  assert.match(html, /Disponible para recibir nuevos casos/);
  assert.doesNotMatch(html, /Completa tu perfil profesional/);
  // Verified lawyer sees honest personalized match heading
  assert.match(html, /Casos que encajan contigo/);
});

test('LawyerHomeDashboard case section title adapts honestly based on profile stage', () => {
  // Stage 1: No specialties configured -> "Casos recientes"
  const htmlStage1 = renderToStaticMarkup(
    React.createElement(LawyerHomeDashboard, {
      lawyerName: 'Louis Arteaga',
      profile: { name: 'Louis Arteaga', city: 'Bogotá' },
    })
  );
  assert.match(htmlStage1, /Casos recientes/);
  assert.doesNotMatch(htmlStage1, /Casos que encajan contigo/);
  assert.doesNotMatch(htmlStage1, /Casos en tus áreas de práctica/);

  // Stage 2: Specialties configured, but not verified -> "Casos en tus áreas de práctica"
  const htmlStage2 = renderToStaticMarkup(
    React.createElement(LawyerHomeDashboard, {
      lawyerName: 'Louis Arteaga',
      profile: {
        name: 'Louis Arteaga',
        city: 'Bogotá',
        specialties: ['Derecho Civil', 'Derecho Comercial'],
      },
    })
  );
  assert.match(htmlStage2, /Casos en tus áreas de práctica/);
  assert.doesNotMatch(htmlStage2, /Casos que encajan contigo/);

  // Stage 3: Verified -> "Casos que encajan contigo"
  const htmlStage3 = renderToStaticMarkup(
    React.createElement(LawyerHomeDashboard, {
      lawyerName: 'Louis Arteaga',
      profile: {
        name: 'Louis Arteaga',
        city: 'Bogotá',
        specialties: ['Derecho Civil', 'Derecho Comercial'],
        verification: 'verified',
      },
    })
  );
  assert.match(htmlStage3, /Casos que encajan contigo/);
});

