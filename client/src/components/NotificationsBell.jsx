import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, BellOff } from 'lucide-react';
import { api } from '../lib/api.js';
import { dayLabel, timeLabel } from '../lib/format.js';

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const ref = useRef(null);
  const loc = useLocation();

  useEffect(() => {
    const load = () => api.get('/notifications').then(setData).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [loc.pathname]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const items = data?.notifications ?? [];
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative grid place-items-center size-10 rounded-xl text-ink-500 hover:text-ink-900 hover:bg-cream-200 transition" aria-label={`Notifications${items.length ? `, ${items.length} due` : ''}`} aria-expanded={open}>
        <Bell className="size-5" strokeWidth={1.8} />
        {items.length > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-clay-500 ring-2 ring-cream-100" />}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] card p-2 z-50 animate-pop">
          <p className="px-3 pt-2 pb-1 text-sm font-semibold">Due soon</p>
          {data && !data.enabled ? (
            <div className="px-3 py-6 text-center text-sm text-ink-500"><BellOff className="size-5 mx-auto mb-2 text-ink-300" />In-app notifications are turned off. <Link to="/app/settings" className="link" onClick={() => setOpen(false)}>Settings</Link></div>
          ) : items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-ink-500">You're all caught up. Nothing due in the next 24 hours.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <Link to="/app/reminders" onClick={() => setOpen(false)} className="flex gap-3 rounded-xl px-3 py-2.5 hover:bg-cream-100">
                    <span className={`mt-1.5 size-2 rounded-full shrink-0 ${n.overdue ? 'bg-clay-500' : 'bg-honey-600'}`} />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium truncate">{n.title}</span>
                      <span className="block text-xs text-ink-500">{n.petName} · {n.overdue ? 'Overdue · ' : ''}{dayLabel(n.scheduledAt)} {timeLabel(n.scheduledAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
