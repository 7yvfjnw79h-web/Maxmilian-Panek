import { Loader2, CloudOff } from 'lucide-react';
import { Button } from './Button.jsx';

export const Spinner = ({ className = 'size-5' }) => <Loader2 className={`${className} animate-spin text-sage-500`} aria-label="Loading" />;

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="grid place-items-center py-24" role="status">
      <div className="flex flex-col items-center gap-3 text-ink-400 text-sm"><Spinner className="size-6" />{label}…</div>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-cream-200 ${className}`} aria-hidden />;
}

export function EmptyState({ icon: Icon, title, children, action, compact }) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'py-8 px-4' : 'py-14 px-6'}`}>
      {Icon && (
        <div className="mb-4 grid place-items-center size-14 rounded-2xl bg-sage-50 text-sage-600 ring-8 ring-sage-50/50">
          <Icon className="size-6" strokeWidth={1.6} />
        </div>
      )}
      <h3 className="text-lg font-semibold">{title}</h3>
      {children && <p className="mt-1.5 max-w-sm text-[15px] text-ink-500 leading-relaxed">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="card p-8 flex flex-col items-center text-center">
      <CloudOff className="size-7 text-clay-500 mb-3" strokeWidth={1.6} />
      <p className="font-medium">We couldn't load this right now</p>
      <p className="text-sm text-ink-500 mt-1">{error?.message}</p>
      {onRetry && <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

const tones = {
  sage: 'bg-sage-50 text-sage-700 ring-sage-200/60',
  lav: 'bg-lav-50 text-lav-600 ring-lav-200/70',
  honey: 'bg-honey-50 text-honey-600 ring-honey-100',
  clay: 'bg-clay-50 text-clay-600 ring-clay-100',
  neutral: 'bg-cream-200/70 text-ink-500 ring-cream-300',
};
export function Badge({ tone = 'neutral', children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]} ${className}`}>{children}</span>;
}
