'use client';

import { useState, useEffect } from 'react';
import { api, browserDB } from '@/lib/browser';
import { statusLabels } from '@/lib/shared';
import { 
  ShieldCheck, 
  FolderOpen, 
  FileText, 
  Download, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertTriangle, 
  Database, 
  Search, 
  RefreshCw, 
  ExternalLink, 
  UserCheck, 
  History, 
  ChevronRight, 
  Lock, 
  Eye, 
  X,
  Server,
  Layers,
  Calendar,
  MapPin,
  Check,
  AlertCircle
} from 'lucide-react';
import Toast from './Toast';

export interface AdminCase {
  id: string;
  owner_id: string;
  title: string;
  category: string;
  city: string;
  service: string;
  urgency?: string;
  status: string;
  description: string;
  public_summary: string;
  counterparty?: string;
  moderation_note?: string;
  created_at: string;
  updated_at: string;
  document_count?: number;
  owner?: {
    id: string;
    name: string;
    city: string;
    role: string;
  } | null;
}

export interface AdminDocument {
  id: string;
  case_id: string;
  name: string;
  path: string;
  mime: string;
  size: number;
  state: 'clean' | 'quarantine' | 'failed' | 'blocked';
  created_at: string;
  extraction_note?: string;
  case?: {
    id: string;
    title: string;
    status: string;
  } | null;
}

export interface AdminStats {
  totalCases: number;
  pendingReview: number;
  published: number;
  draft: number;
  totalDocuments: number;
  pendingLawyers: number;
  storageBucket: string;
}

let adminDashboardCache: {
  cases: AdminCase[];
  documents: AdminDocument[];
  profiles: any[];
  auditLog: any[];
  stats: AdminStats;
  storageInfo: { exists?: boolean; totalFiles?: number; ready?: boolean } | null;
} | null = null;

export default function AdminDashboard({ onNotice }: { onNotice?: (s: string) => void }) {
  const [activeTab, setActiveTab] = useState<'cases' | 'documents' | 'lawyers' | 'storage' | 'audit'>('cases');
  const [caseFilter, setCaseFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(() => !adminDashboardCache);
  const [refreshing, setRefreshing] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Data states (initialized from stale-while-revalidate cache so revisiting never flashes 0s)
  const [cases, setCases] = useState<AdminCase[]>(() => adminDashboardCache?.cases || []);
  const [documents, setDocuments] = useState<AdminDocument[]>(() => adminDashboardCache?.documents || []);
  const [profiles, setProfiles] = useState<any[]>(() => adminDashboardCache?.profiles || []);
  const [auditLog, setAuditLog] = useState<any[]>(() => adminDashboardCache?.auditLog || []);
  const [stats, setStats] = useState<AdminStats>(
    () =>
      adminDashboardCache?.stats || {
        totalCases: 0,
        pendingReview: 0,
        published: 0,
        draft: 0,
        totalDocuments: 0,
        pendingLawyers: 0,
        storageBucket: 'case-files'
      }
  );
  const [storageInfo, setStorageInfo] = useState<{ exists?: boolean; totalFiles?: number; ready?: boolean } | null>(
    () => adminDashboardCache?.storageInfo || null
  );

  // Selected Case Modal
  const [inspectCaseId, setInspectCaseId] = useState<string | null>(null);
  const [inspectCaseData, setInspectCaseData] = useState<{
    case: AdminCase;
    owner: any;
    documents: AdminDocument[];
    audit: any[];
    events: any[];
  } | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [modNote, setModNote] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    if (onNotice) onNotice(msg);
  };

  const loadData = async () => {
    if (adminDashboardCache) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const data = await api('admin');
      const nextCases = data?.cases || [];
      const nextDocs = data?.documents || [];
      const nextProfiles = data?.profiles || [];
      const nextAudit = data?.audit || [];
      const nextStats = data?.stats || stats;
      if (data) {
        setCases(nextCases);
        setDocuments(nextDocs);
        setProfiles(nextProfiles);
        setAuditLog(nextAudit);
        if (data.stats) setStats(nextStats);
      }
      let nextStorage = storageInfo;
      try {
        const s = await api('admin/storage');
        nextStorage = s;
        setStorageInfo(s);
      } catch {}
      adminDashboardCache = {
        cases: nextCases,
        documents: nextDocs,
        profiles: nextProfiles,
        auditLog: nextAudit,
        stats: nextStats,
        storageInfo: nextStorage
      };
    } catch (err: any) {
      setError(err.message || 'Error cargando datos administrativos');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openInspectCase = async (id: string) => {
    setInspectCaseId(id);
    setInspectLoading(true);
    setModNote('');
    try {
      const res = await api('admin/cases/' + id);
      setInspectCaseData(res);
      if (res.case?.status === 'review' && res.case?.moderation_note) {
        setModNote(res.case.moderation_note);
      }
    } catch (err: any) {
      notify('Error al cargar expediente: ' + err.message);
      setInspectCaseId(null);
    } finally {
      setInspectLoading(false);
    }
  };

  const executeCaseAction = async (action: 'approve' | 'request_changes' | 'reject' | 'pause' | 'close') => {
    if (!inspectCaseId) return;
    setActionBusy(true);
    try {
      await api('admin/cases/' + inspectCaseId, 'PATCH', {
        action,
        note: modNote.trim() || undefined
      });
      notify('Decisión registrada con éxito.');
      setInspectCaseId(null);
      setInspectCaseData(null);
      await loadData();
    } catch (err: any) {
      notify('Error: ' + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDownloadDoc = async (docId: string, filename: string) => {
    try {
      notify('Descargando archivo…');
      const { data } = await browserDB()!.auth.getSession();
      const res = await fetch('/api/admin/documents/' + docId, {
        headers: { Authorization: 'Bearer ' + data.session?.access_token }
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'No se pudo descargar el archivo.');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      notify('Archivo descargado correctamente.');
    } catch (err: any) {
      notify('Error al descargar: ' + err.message);
    }
  };

  const handleDocumentStateChange = async (docId: string, newState: 'clean' | 'quarantine' | 'failed') => {
    setActionBusy(true);
    try {
      await api('admin/documents/' + docId + '/state', 'POST', { state: newState });
      notify('Estado del documento actualizado a ' + newState);
      if (inspectCaseId) {
        openInspectCase(inspectCaseId);
      }
      loadData();
    } catch (err: any) {
      notify('Error al actualizar estado: ' + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleInitStorage = async () => {
    setActionBusy(true);
    try {
      const res = await api('admin/storage/init', 'POST');
      if (res.ok) {
        notify('Infraestructura de Supabase verificada: Bucket "case-files" activo y asegurado.');
        const s = await api('admin/storage');
        setStorageInfo(s);
      }
    } catch (err: any) {
      notify('Error verificando storage: ' + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleModerateLawyer = async (lawyerId: string, decision: 'verified' | 'rejected', note: string) => {
    setActionBusy(true);
    try {
      await api('admin/' + lawyerId, 'PATCH', { verification: decision, note });
      notify('Estado del profesional actualizado.');
      loadData();
    } catch (err: any) {
      notify('Error: ' + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleFeatured = async (lawyerId: string, current: boolean) => {
    setActionBusy(true);
    try {
      await api('admin/' + lawyerId, 'PATCH', { featured: !current });
      notify('Estado destacado actualizado.');
      loadData();
    } catch (err: any) {
      notify('Error: ' + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  // Filter cases
  const filteredCases = cases.filter(c => {
    const matchesFilter = caseFilter === 'all' || c.status === caseFilter;
    const matchesQuery = !searchQuery || 
      (c.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.category || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.city || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.owner?.name || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesQuery;
  });

  return (
    <div className="admin-console" style={{ paddingBottom: 60 }}>
      {/* Toast feedback */}
      <Toast
        message={toastMsg}
        duration={4500}
        onClose={() => setToastMsg('')}
        portal={false}
        style={{ zIndex: 9999 }}
      />

      {/* Top Banner */}
      <div className="page-heading" style={{ flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span className="overline" style={{ color: 'var(--purple)', fontWeight: 700, margin: 0 }}>
              CONSOLA DE ADMINISTRACIÓN · MATCHJURÍDICO
            </span>
            <span style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: 5, 
              fontSize: 11, 
              background: '#eef8f0', 
              color: '#27683b', 
              padding: '2px 8px', 
              borderRadius: 12, 
              fontWeight: 600 
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#27683b' }} />
              Almacenamiento activo
            </span>
          </div>
          <h1 style={{ fontSize: 32, marginBottom: 6 }}>Supervisión y Aprobación</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            Revisa expedientes, gestiona publicaciones, valida tarjetas profesionales y audita documentos.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button 
            className="button outline small" 
            onClick={loadData} 
            disabled={loading || refreshing || actionBusy}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <RefreshCw size={14} className={loading || refreshing ? 'spin-icon' : ''} />
            {refreshing ? 'Actualizando…' : 'Actualizar'}
          </button>
        </div>
      </div>

      {/* KPI Cards Bar */}
      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: 28 }}>
        <div style={{ background: stats.pendingReview > 0 ? '#fff8e8' : 'white', borderColor: stats.pendingReview > 0 ? '#e8c97e' : 'var(--line)' }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            En revisión (Pendientes)
            {stats.pendingReview > 0 && <AlertCircle size={15} color="#b87b00" />}
          </span>
          <b style={{ color: stats.pendingReview > 0 ? '#996300' : 'var(--ink)' }}>{loading ? '—' : stats.pendingReview}</b>
          <small style={{ fontSize: 10, color: 'var(--muted)' }}>Requieren decisión del administrador</small>
        </div>

        <div>
          <span>Total Expedientes</span>
          <b>{loading ? '—' : stats.totalCases}</b>
          <small style={{ fontSize: 10, color: 'var(--muted)' }}>
            {loading ? 'Sincronizando…' : `${stats.published} publicados · ${stats.draft} borradores`}
          </small>
        </div>

        <div>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            Documentos adjuntos
            <Database size={15} color="var(--purple)" />
          </span>
          <b>{loading ? '—' : stats.totalDocuments}</b>
          <small style={{ fontSize: 10, color: 'var(--muted)' }}>Repositorio privado de expedientes</small>
        </div>

        <div>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            Abogados por Habilitar
            <UserCheck size={15} color="var(--purple)" />
          </span>
          <b>{loading ? '—' : stats.pendingLawyers}</b>
          <small style={{ fontSize: 10, color: 'var(--muted)' }}>Pendientes de verificación de T.P.</small>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="tabs" style={{ marginBottom: 24 }}>
        <button 
          className={activeTab === 'cases' ? 'active' : ''} 
          onClick={() => setActiveTab('cases')}
        >
          <FolderOpen size={16} />
          Expedientes y Casos <span>{loading ? '—' : cases.length}</span>
        </button>
        <button 
          className={activeTab === 'documents' ? 'active' : ''} 
          onClick={() => setActiveTab('documents')}
        >
          <FileText size={16} />
          Documentos <span>{loading ? '—' : documents.length}</span>
        </button>
        <button 
          className={activeTab === 'lawyers' ? 'active' : ''} 
          onClick={() => setActiveTab('lawyers')}
        >
          <UserCheck size={16} />
          Abogados y Habilitación <span>{loading ? '—' : profiles.filter(p => p.verification === 'pending').length}</span>
        </button>
        <button 
          className={activeTab === 'storage' ? 'active' : ''} 
          onClick={() => setActiveTab('storage')}
        >
          <Server size={16} />
          Almacenamiento
        </button>
        <button 
          className={activeTab === 'audit' ? 'active' : ''} 
          onClick={() => setActiveTab('audit')}
        >
          <History size={16} />
          Auditoría
        </button>
      </div>

      {error && (
        <div className="notice-panel error" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      {/* TAB 1: CASES & MODERATION */}
      {activeTab === 'cases' && (
        <section>
          {/* Filter Pills and Search */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: loading ? 'Todos' : `Todos (${cases.length})` },
                { id: 'review', label: loading ? 'En revisión · Pendientes' : `En revisión · Pendientes (${cases.filter(c => c.status === 'review').length})` },
                { id: 'draft', label: loading ? 'Borradores' : `Borradores (${cases.filter(c => c.status === 'draft').length})` },
                { id: 'published', label: loading ? 'Publicados' : `Publicados (${cases.filter(c => c.status === 'published').length})` },
                { id: 'engaged', label: loading ? 'En acompañamiento' : `En acompañamiento (${cases.filter(c => c.status === 'engaged').length})` },
                { id: 'closed', label: loading ? 'Cerrados' : `Cerrados (${cases.filter(c => c.status === 'closed').length})` }
              ].map(f => (
                <button
                  key={f.id}
                  className={'button small ' + (caseFilter === f.id ? '' : 'outline')}
                  onClick={() => setCaseFilter(f.id)}
                  style={{ fontSize: 12, padding: '6px 14px', minHeight: 34 }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="search" style={{ maxWidth: 450 }}>
              <Search size={16} />
              <input
                placeholder="Buscar por título, área legal, cliente o ciudad…"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="admin-sheet-list" aria-label="Cargando expedientes">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="admin-sheet-skeleton-row">
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="admin-skel-bar" style={{ width: '36%', height: 15 }} />
                    <div className="admin-skel-bar" style={{ width: '62%' }} />
                    <div className="admin-skel-bar" style={{ width: '28%', height: 10 }} />
                  </div>
                  <div className="admin-skel-bar" style={{ width: 110, height: 26, borderRadius: 999 }} />
                  <div className="admin-skel-bar" style={{ width: 120, height: 34, borderRadius: 10 }} />
                </div>
              ))}
            </div>
          ) : filteredCases.length === 0 ? (
            <div className="panel" style={{ textAlign: 'center', padding: '40px 20px' }}>
              <FolderOpen size={36} color="var(--muted)" style={{ margin: '0 auto 12px' }} />
              <h3>No hay casos en este filtro</h3>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                {searchQuery ? 'Prueba con otro término de búsqueda.' : 'No se encontraron expedientes con este estado.'}
              </p>
            </div>
          ) : (
            <div className="admin-sheet-list">
              {filteredCases.map(c => (
                <div key={c.id} className="admin-sheet-row">
                  <div className="admin-sheet-row-main">
                    <div className="admin-sheet-row-title">
                      <span>{c.title}</span>
                      {c.urgency === 'urgent' && (
                        <span className="case-ed-urgency-chip">Prioritario</span>
                      )}
                    </div>
                    {c.public_summary && (
                      <p className="admin-sheet-row-excerpt">{c.public_summary}</p>
                    )}
                    <div className="admin-sheet-row-meta">
                      <span>Cliente: <b>{c.owner?.name || 'Usuario ' + c.owner_id.slice(0, 8)}</b></span>
                      <span>·</span>
                      <span>{c.document_count || 0} {(c.document_count || 0) === 1 ? 'documento' : 'documentos'}</span>
                      <span>·</span>
                      <span>Actualizado {new Date(c.updated_at).toLocaleDateString('es-CO')}</span>
                    </div>
                  </div>

                  <div style={{ fontSize: 12.5, color: 'var(--mj-ink-soft)' }}>
                    <strong style={{ display: 'block', fontWeight: 600 }}>{c.category}</strong>
                    <span style={{ fontSize: 11.5, color: 'var(--mj-muted)' }}>{c.city || 'Colombia'}</span>
                  </div>

                  <div>
                    <span className={`case-ed-status-pill ${c.status === 'engaged' ? 'is-engaged' : c.status === 'closed' ? 'is-closed' : c.status === 'review' || c.status === 'draft' ? 'is-review' : ''}`}>
                      <span className="dot" />
                      {statusLabels[c.status] || c.status}
                    </span>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="case-ed-outline-btn"
                      onClick={() => openInspectCase(c.id)}
                    >
                      <Eye size={14} />
                      {c.status === 'review' ? 'Revisar y decidir' : 'Ver expediente'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: DOCUMENTS */}
      {activeTab === 'documents' && (
        <section>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 18 }}>Documentos de expedientes</h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                Inventario privado de archivos cargados por clientes y abogados.
              </p>
            </div>
            <button
              className="case-ed-outline-btn"
              onClick={loadData}
              disabled={loading || refreshing || actionBusy}
            >
              <RefreshCw size={14} className={loading || refreshing ? 'spin-icon' : ''} />
              {refreshing ? 'Actualizando…' : 'Actualizar lista'}
            </button>
          </div>

          {loading ? (
            <div className="admin-sheet-list" aria-label="Cargando documentos">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="admin-sheet-skeleton-row">
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="admin-skel-bar" style={{ width: '42%', height: 14 }} />
                    <div className="admin-skel-bar" style={{ width: '30%', height: 10 }} />
                  </div>
                  <div className="admin-skel-bar" style={{ width: 100, height: 24, borderRadius: 999 }} />
                  <div className="admin-skel-bar" style={{ width: 110, height: 34, borderRadius: 10 }} />
                </div>
              ))}
            </div>
          ) : documents.length === 0 ? (
            <p className="notice-panel">No hay documentos registrados todavía.</p>
          ) : (
            <div className="admin-sheet-list">
              {documents.map(d => (
                <div
                  key={d.id}
                  className="admin-sheet-row"
                  style={{ gridTemplateColumns: 'minmax(0, 1.8fr) auto auto' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <FileText size={18} style={{ color: '#6b2535', flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 13.5, display: 'block', overflowWrap: 'anywhere', color: '#1e1819' }}>{d.name}</b>
                      <div className="admin-sheet-row-meta" style={{ marginTop: 2 }}>
                        <span>{(d.size / 1024).toFixed(1)} KB</span>
                        {d.case && (
                          <>
                            <span>·</span>
                            <span>Caso: <b>{d.case.title}</b></span>
                          </>
                        )}
                        <span>·</span>
                        <span>{new Date(d.created_at).toLocaleDateString('es-CO')}</span>
                      </div>
                    </div>
                  </div>

                  <span className={`case-ed-status-pill ${d.state === 'clean' ? 'is-engaged' : d.state === 'failed' ? 'is-closed' : 'is-review'}`}>
                    <span className="dot" />
                    {d.state === 'clean' ? 'Disponible' : d.state === 'quarantine' ? 'Pendiente de validación' : 'Error'}
                  </span>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {d.state !== 'clean' && (
                      <button
                        type="button"
                        className="case-ed-outline-btn"
                        onClick={() => handleDocumentStateChange(d.id, 'clean')}
                        disabled={actionBusy}
                      >
                        Aprobar archivo
                      </button>
                    )}
                    <button
                      type="button"
                      className="case-ed-outline-btn"
                      onClick={() => handleDownloadDoc(d.id, d.name)}
                    >
                      <Download size={13} /> Descargar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: LAWYERS VERIFICATION */}
      {activeTab === 'lawyers' && (
        <section>
          <h2 style={{ fontSize: 20, marginBottom: 14 }}>Profesionales Registrados</h2>
          <div style={{ display: 'grid', gap: 16 }}>
            {profiles.map(p => (
              <article key={p.id} className="panel" style={{ padding: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                  <div>
                    <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>{p.name}</h3>
                    <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--muted)' }}>
                      T.P. <b>{p.license || 'No informada'}</b> · {p.city} · 
                      <span style={{ 
                        marginLeft: 6,
                        fontWeight: 600, 
                        color: p.verification === 'verified' ? '#226938' : p.verification === 'pending' ? '#8a5c00' : '#a32938' 
                      }}>
                        {p.verification === 'verified' ? 'Habilitado' : p.verification === 'pending' ? 'Pendiente' : 'Requiere ajustes'}
                      </span>
                    </p>
                    <p style={{ fontSize: 13, margin: '6px 0', lineHeight: 1.6 }}>{p.bio || 'Sin descripción'}</p>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                      {(p.specialties || []).map((s: string) => (
                        <span key={s} className="tag soft" style={{ fontSize: 10 }}>{s}</span>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
                    <button
                      className={'button small ' + (p.featured ? '' : 'outline')}
                      onClick={() => handleToggleFeatured(p.id, !!p.featured)}
                      style={{ fontSize: 11, minHeight: 32 }}
                    >
                      {p.featured ? '★ Destacado' : '☆ Marcar destacado'}
                    </button>
                  </div>
                </div>

                {p.verification_note && (
                  <p className="notice-panel" style={{ margin: '14px 0 0', fontSize: 11 }}>
                    <b>Última revisión:</b> {p.verification_note}
                  </p>
                )}

                {/* Moderation Form — Only open by default when lawyer is pending review */}
                {p.verification === 'verified' ? (
                  <details style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #f0e8df' }}>
                    <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 600, color: '#7a6f6d' }}>
                      Modificar estado de verificación
                    </summary>
                    <form
                      style={{ marginTop: 12 }}
                      onSubmit={e => {
                        e.preventDefault();
                        const form = new FormData(e.currentTarget);
                        const dec = form.get('decision') as 'verified' | 'rejected';
                        const note = form.get('note') as string;
                        if (dec && note) handleModerateLawyer(p.id, dec, note);
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: 10, alignItems: 'flex-end' }}>
                        <div>
                          <label style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>Nueva decisión:</label>
                          <select name="decision" required defaultValue="rejected" style={{ fontSize: 12 }}>
                            <option value="rejected">Solicitar ajustes / suspender</option>
                            <option value="verified">Mantener habilitado</option>
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>Motivo (mín. 20 caracteres):</label>
                          <input
                            name="note"
                            required
                            minLength={20}
                            maxLength={2000}
                            placeholder="Motivo de la revisión administrativa…"
                            style={{ fontSize: 12 }}
                          />
                        </div>
                        <button className="button small" disabled={actionBusy} style={{ minHeight: 40 }}>
                          Guardar
                        </button>
                      </div>
                    </form>
                  </details>
                ) : (
                  <form
                    style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0e8df' }}
                    onSubmit={e => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      const dec = form.get('decision') as 'verified' | 'rejected';
                      const note = form.get('note') as string;
                      if (dec && note) {
                        handleModerateLawyer(p.id, dec, note);
                      }
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: 10, alignItems: 'flex-end' }}>
                      <div>
                        <label style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>Decisión:</label>
                        <select name="decision" required defaultValue="" style={{ fontSize: 12 }}>
                          <option value="" disabled>Seleccionar…</option>
                          <option value="verified">Aprobar habilitación</option>
                          <option value="rejected">Pedir ajustes / rechazar</option>
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>Comprobación / Motivo (mín. 20 caracteres):</label>
                        <input
                          name="note"
                          required
                          minLength={20}
                          maxLength={2000}
                          placeholder="Fuente oficial consultada (SIRNA), fecha o ajustes requeridos…"
                          style={{ fontSize: 12 }}
                        />
                      </div>
                      <button className="button small" disabled={actionBusy} style={{ minHeight: 40 }}>
                        Guardar
                      </button>
                    </div>
                  </form>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: SUPABASE STORAGE INFRASTRUCTURE */}
      {activeTab === 'storage' && (
        <section>
          <div className="panel" style={{ maxWidth: 760 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: '#f2e9dc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--purple)' }}>
                <Server size={22} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Infraestructura de Supabase Storage</h2>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>Configuración y conectividad del bucket de archivos</p>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: '#faf6f0', borderRadius: 10 }}>
                <span style={{ fontSize: 13 }}>Bucket Principal:</span>
                <code style={{ fontSize: 13, fontWeight: 700 }}>case-files</code>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: '#faf6f0', borderRadius: 10 }}>
                <span style={{ fontSize: 13 }}>Nivel de Acceso:</span>
                <span style={{ fontSize: 13, color: '#226938', fontWeight: 600 }}>Privado (Proxied via API + Service Role)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: '#faf6f0', borderRadius: 10 }}>
                <span style={{ fontSize: 13 }}>Límite por archivo:</span>
                <span style={{ fontSize: 13 }}>10 MB (validación MIME estricta)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: '#faf6f0', borderRadius: 10 }}>
                <span style={{ fontSize: 13 }}>Formatos soportados:</span>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>PDF, DOCX, TXT, PNG, JPEG</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: '#faf6f0', borderRadius: 10 }}>
                <span style={{ fontSize: 13 }}>Estado de Conexión:</span>
                <span style={{ 
                  fontSize: 13, 
                  fontWeight: 600, 
                  color: storageInfo?.exists ? '#226938' : '#a32938' 
                }}>
                  {storageInfo?.exists ? '✓ Bucket case-files verificado y activo' : 'Bucket no verificado'}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button 
                className="button"
                onClick={handleInitStorage}
                disabled={actionBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <CheckCircle2 size={16} />
                Verificar y Asegurar Bucket en Supabase
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: AUDIT LOG */}
      {activeTab === 'audit' && (
        <section>
          <h2 style={{ fontSize: 20, marginBottom: 14 }}>Historial de Decisiones y Auditoría</h2>
          <div style={{ display: 'grid', gap: 10 }}>
            {auditLog.map(a => (
              <article key={a.id} className="panel" style={{ padding: '16px 20px', margin: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <b style={{ color: 'var(--purple-dark)', fontSize: 13 }}>{a.action}</b>
                  <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                    {new Date(a.created_at).toLocaleString('es-CO')}
                  </span>
                </div>
                <p style={{ fontSize: 12, margin: '4px 0', color: 'var(--muted)' }}>
                  Actor: <code>{a.actor_id}</code> · Referencia: <code>{a.target_id}</code>
                </p>
                {a.note && (
                  <p style={{ fontSize: 12, margin: '6px 0 0', background: '#faf6f0', padding: '8px 12px', borderRadius: 8, overflowWrap: 'anywhere' }}>
                    {a.note}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* CASE INSPECTION MODAL — Clean Editorial Sheet with State-Aware Actions */}
      {inspectCaseId && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(30, 24, 25, 0.55)',
            backdropFilter: 'blur(4px)',
            zIndex: 9000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setInspectCaseId(null)}
        >
          <div className="admin-modal-sheet" onClick={e => e.stopPropagation()}>
            {inspectLoading || !inspectCaseData ? (
              <div style={{ padding: 32 }}>
                <p className="notice-panel" style={{ margin: 0 }}>Cargando expediente completo…</p>
              </div>
            ) : (() => {
              const st = inspectCaseData.case.status;
              const isPublished = st === 'published';
              const isReview = st === 'review';
              const isDraft = st === 'draft';
              const isEngaged = st === 'engaged';
              const isClosed = st === 'closed';
              return (
                <>
                  {/* Clean Editorial Header */}
                  <div className="admin-modal-head">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                        <span className={`case-ed-status-pill ${isEngaged ? 'is-engaged' : isClosed ? 'is-closed' : isReview || isDraft ? 'is-review' : ''}`}>
                          <span className="dot" />
                          {statusLabels[st] || st}
                        </span>
                        <span className="case-area-chip">{inspectCaseData.case.category}</span>
                        <span style={{ fontSize: 12, color: '#7a6f6d' }}>
                          {inspectCaseData.case.city || 'Colombia'} · Caso #MJ-{inspectCaseData.case.id.replace(/-/g, '').slice(0, 4).toUpperCase()}
                        </span>
                      </div>
                      <h2 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#1e1819' }}>
                        {inspectCaseData.case.title}
                      </h2>
                      <p style={{ fontSize: 12.5, color: '#7a6f6d', margin: 0 }}>
                        Cliente: <strong style={{ color: '#3a3132' }}>{inspectCaseData.owner?.name || inspectCaseData.case.owner_id}</strong> · Creado el {new Date(inspectCaseData.case.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectCaseId(null)}
                      className="case-ed-icon-btn"
                      aria-label="Cerrar ventana"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {/* Editorial Reading Body (Typographic Sections separated by Hairlines — Zero Card Soup) */}
                  <div className="admin-modal-body">
                    <section className="admin-doc-section">
                      <div className="admin-doc-section-head">
                        <h4>Resumen visible para abogados</h4>
                        <span className="admin-visibility-tag">Público anónimo</span>
                      </div>
                      <p className="admin-editorial-prose">
                        {inspectCaseData.case.public_summary || 'No se ha definido resumen público.'}
                      </p>
                    </section>

                    <section className="admin-doc-section">
                      <div className="admin-doc-section-head">
                        <h4>Relato completo del cliente</h4>
                        <span className="admin-visibility-tag is-private">Privado · Solo bajo autorización</span>
                      </div>
                      <p className="admin-editorial-prose is-private">
                        {inspectCaseData.case.description || 'Sin relato detallado.'}
                      </p>
                    </section>

                    <section className="admin-doc-section">
                      <div className="admin-doc-section-head">
                        <h4>Documentos adjuntos ({inspectCaseData.documents.length})</h4>
                      </div>
                      {inspectCaseData.documents.length === 0 ? (
                        <p style={{ fontSize: 13, color: '#7a6f6d', margin: 0 }}>Este expediente no tiene archivos adjuntos.</p>
                      ) : (
                        <div className="admin-file-rows">
                          {inspectCaseData.documents.map(doc => (
                            <div key={doc.id} className="admin-file-row">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                                <FileText size={16} style={{ color: '#6b2535', flexShrink: 0 }} />
                                <div style={{ minWidth: 0 }}>
                                  <strong style={{ fontSize: 13, display: 'block', color: '#1e1819', overflowWrap: 'anywhere' }}>{doc.name}</strong>
                                  <small style={{ fontSize: 11.5, color: '#7a6f6d' }}>
                                    {(doc.size / 1024).toFixed(1)} KB ·{' '}
                                    <span style={{ color: doc.state === 'clean' ? '#1f6b45' : '#9c6112', fontWeight: 600 }}>
                                      {doc.state === 'clean' ? 'Disponible' : 'Pendiente de validación'}
                                    </span>
                                  </small>
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                  type="button"
                                  className="case-ed-outline-btn"
                                  style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                                  onClick={() => handleDownloadDoc(doc.id, doc.name)}
                                >
                                  <Download size={13} /> Descargar
                                </button>
                                {doc.state !== 'clean' && (
                                  <button
                                    type="button"
                                    className="case-ed-primary-btn"
                                    style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                                    disabled={actionBusy}
                                    onClick={() => handleDocumentStateChange(doc.id, 'clean')}
                                  >
                                    Aprobar archivo
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* State-Aware Administrative Actions */}
                    <section className="admin-doc-section">
                      <div className="admin-doc-section-head">
                        <h4>Estado y acciones administrativas</h4>
                      </div>

                      {isPublished && (
                        <div className="ed-privacy-strip" style={{ marginBottom: 8 }}>
                          <CheckCircle2 size={15} />
                          <span>Este caso ya está publicado y visible de forma anónima para abogados verificados.</span>
                        </div>
                      )}
                      {isEngaged && (
                        <div className="ed-privacy-strip" style={{ marginBottom: 8 }}>
                          <CheckCircle2 size={15} />
                          <span>Este caso ya se encuentra en acompañamiento activo con un abogado elegido.</span>
                        </div>
                      )}
                      {isDraft && (
                        <div className="ed-privacy-strip is-neutral" style={{ marginBottom: 8 }}>
                          <Clock size={14} />
                          <span>Borrador privado del cliente (aún no publicado en el marketplace).</span>
                        </div>
                      )}
                      {isClosed && (
                        <div className="ed-privacy-strip is-neutral" style={{ marginBottom: 0 }}>
                          <span>Este caso se encuentra cerrado (solo consulta).</span>
                        </div>
                      )}

                      {!isClosed && (
                        <>
                          {(isReview || isPublished) && (
                            <div style={{ marginTop: 4 }}>
                              <label style={{ fontSize: 12, display: 'block', marginBottom: 6, fontWeight: 600, color: '#4e4443' }}>
                                {isReview
                                  ? 'Observación para el cliente (opcional al aprobar, recomendada si pides ajustes):'
                                  : 'Motivo en caso de pausar o cerrar el caso:'}
                              </label>
                              <textarea
                                value={modNote}
                                onChange={e => setModNote(e.target.value)}
                                placeholder={
                                  isReview
                                    ? 'Ej. Resumen claro y sin datos personales expuestos.'
                                    : 'Escribe el motivo solo si necesitas pausar o retirar esta publicación…'
                                }
                                rows={2}
                                style={{ fontSize: 13 }}
                              />
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
                            {isReview && (
                              <>
                                <button
                                  type="button"
                                  className="case-ed-primary-btn"
                                  disabled={actionBusy}
                                  onClick={() => executeCaseAction('approve')}
                                  style={{ background: '#1f6b45' }}
                                >
                                  <CheckCircle2 size={15} /> Aprobar y publicar
                                </button>
                                <button
                                  type="button"
                                  className="case-ed-outline-btn"
                                  disabled={actionBusy}
                                  onClick={() => executeCaseAction('request_changes')}
                                >
                                  <AlertTriangle size={14} /> Solicitar ajustes
                                </button>
                                <button
                                  type="button"
                                  className="case-ed-outline-btn"
                                  disabled={actionBusy}
                                  onClick={() => executeCaseAction('reject')}
                                  style={{ borderColor: '#e5b8c0', color: '#9d2d3d' }}
                                >
                                  <XCircle size={14} /> Rechazar
                                </button>
                              </>
                            )}

                            {isPublished && (
                              <>
                                <button
                                  type="button"
                                  className="case-ed-outline-btn"
                                  disabled={actionBusy}
                                  onClick={() => executeCaseAction('pause')}
                                >
                                  Pausar publicación
                                </button>
                                <button
                                  type="button"
                                  className="case-ed-outline-btn"
                                  disabled={actionBusy}
                                  onClick={() => executeCaseAction('close')}
                                  style={{ borderColor: '#e5b8c0', color: '#9d2d3d' }}
                                >
                                  Cerrar caso
                                </button>
                              </>
                            )}

                            {isDraft && (
                              <button
                                type="button"
                                className="case-ed-outline-btn"
                                disabled={actionBusy}
                                onClick={() => executeCaseAction('approve')}
                              >
                                <CheckCircle2 size={14} /> Publicar manualmente
                              </button>
                            )}

                            {isEngaged && (
                              <button
                                type="button"
                                className="case-ed-outline-btn"
                                disabled={actionBusy}
                                onClick={() => executeCaseAction('close')}
                                style={{ borderColor: '#e5b8c0', color: '#9d2d3d' }}
                              >
                                Cerrar acompañamiento
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </section>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
