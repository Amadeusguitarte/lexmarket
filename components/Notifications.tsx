'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Bell, X } from 'lucide-react';
import { api, browserDB } from '@/lib/browser';
import type { Row } from './Forms';

export default function Notifications({
  userId,
  onSelect,
}: {
  userId: string;
  onSelect: (n: Row) => void;
}) {
  const [items, setItems] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    try {
      const d = await api('notifications');
      setItems(Array.isArray(d?.items) ? d.items : []);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
    const db = browserDB();
    const channel = db
      ? db
          .channel('notifications-' + userId)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'notifications', filter: 'recipient_id=eq.' + userId },
            () => {
              void load();
              window.dispatchEvent(new Event('lexmarket-update'));
            }
          )
          .subscribe()
      : null;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 20000);
    return () => {
      clearInterval(timer);
      if (db && channel) void db.removeChannel(channel);
    };
  }, [load, userId]);

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    setPos({
      top: Math.round(rect.bottom + 10),
      right: Math.max(16, Math.round(window.innerWidth - rect.right)),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !buttonRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, updatePosition]);

  async function read(ids: string[]) {
    if (!ids.length) return;
    try {
      await api('notifications', 'PATCH', { ids });
      setItems((list) =>
        list.map((n) => (ids.includes(n.id) ? { ...n, read_at: new Date().toISOString() } : n))
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const count = items.filter((n) => !n.read_at).length;

  const popover =
    open && typeof document !== 'undefined'
      ? createPortal(
          <section
            ref={popoverRef}
            className="notification-popover is-portaled"
            aria-label="Notificaciones"
            style={
              pos
                ? { top: pos.top + 'px', right: pos.right + 'px' }
                : { top: '70px', right: '26px' }
            }
          >
            <header className="messenger-heading">
              <b>Novedades</b>
              <button
                type="button"
                className="icon-button"
                aria-label="Cerrar notificaciones"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </header>
            {error && <p role="alert">{error}</p>}
            <button
              type="button"
              className="text-button"
              onClick={() => void read(items.filter((n) => !n.read_at).map((n) => n.id))}
            >
              Marcar todas como leídas
            </button>
            <div>
              {items.map((n) => (
                <button
                  type="button"
                  className={'notification-row ' + (!n.read_at ? 'unread' : '')}
                  key={n.id}
                  onClick={() => {
                    void read([n.id]);
                    setOpen(false);
                    onSelect(n);
                  }}
                >
                  <b>{n.title}</b>
                  <small>{new Date(n.created_at).toLocaleString('es-CO')}</small>
                </button>
              ))}
              {!items.length && (
                <p className="chat-empty">
                  Aquí llegarán los mensajes, intereses, propuestas y decisiones sobre tu cuenta.
                </p>
              )}
            </div>
          </section>,
          document.body
        )
      : null;

  return (
    <div className="notification-center">
      <button
        ref={buttonRef}
        type="button"
        className="icon-button"
        aria-expanded={open}
        aria-label={'Notificaciones' + (count ? ', ' + count + ' nuevas' : '')}
        onClick={() => setOpen((v) => !v)}
      >
        <Bell size={21} />
        {count > 0 && <b className="unread-pill">{count}</b>}
      </button>
      {popover}
    </div>
  );
}
