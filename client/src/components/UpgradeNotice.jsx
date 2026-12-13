import { Sparkles } from 'lucide-react';
import { Button } from './ui';

export function UpgradeNotice({ title = 'Part of PetPocket Plus', children, compact }) {
  return (
    <div className={`rounded-2xl border border-lav-200 bg-gradient-to-br from-lav-50 to-cream-50 ${compact ? 'p-4' : 'p-6'} flex flex-col sm:flex-row sm:items-center gap-4`}>
      <span className="grid place-items-center size-11 shrink-0 rounded-2xl bg-white text-lav-600 shadow-[var(--shadow-soft)]"><Sparkles className="size-5" strokeWidth={1.7} /></span>
      <div className="flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-ink-500 mt-0.5 leading-relaxed">{children}</p>
      </div>
      <Button to="/app/billing" size="sm" className="self-start sm:self-auto">See Plus — €2.99/mo</Button>
    </div>
  );
}
