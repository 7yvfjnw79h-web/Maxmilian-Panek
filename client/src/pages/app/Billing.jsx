import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FlaskConical, Receipt, ExternalLink, Clock } from 'lucide-react';
import { api } from '../../lib/api.js';
import { usePlan } from '../../context/PlanContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Button, PageLoader, Badge, ConfirmDialog, EmptyState } from '../../components/ui';
import { PageHeader } from '../../components/PageHeader.jsx';
import { PricingCards } from '../../components/PricingCards.jsx';
import { dateLong, dateShort, money } from '../../lib/format.js';

export default function Billing() {
  const { billing, plan, reload } = usePlan();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const c = params.get('checkout');
    if (c === 'success') { toast.success('Thanks! Your subscription will be active as soon as the payment is confirmed.'); reload(); }
    if (c === 'canceled') toast.error('Checkout was canceled. You have not been charged.');
    if (c) setParams({}, { replace: true });
  }, []); // eslint-disable-line

  if (!billing) return <PageLoader />;
  const sub = billing.subscription;
  const demo = billing.mode === 'demo';
  const unavailable = billing.mode === 'unavailable';

  const run = async (key, fn, msg) => {
    setBusy(key);
    try { const r = await fn(); if (r?.url) { window.location.href = r.url; return; } if (msg) toast.success(msg); await reload(); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const upgrade = () => run('up', () => api.post('/billing/checkout'), demo ? 'PetPocket Plus is active (demo mode — no charge)' : null);

  return (
    <div className="animate-fade-up space-y-6 pb-10">
      <PageHeader title="Plan & billing" description="Manage your PetPocket subscription." />

      {demo && (
        <div className="flex gap-3 rounded-2xl border border-honey-100 bg-honey-50 px-5 py-4 text-sm text-honey-600">
          <FlaskConical className="size-5 shrink-0" />
          <p><strong>Subscription demo mode.</strong> No payment provider is connected, so upgrading switches plans without charging anything. Real billing (Stripe) turns on automatically once valid credentials are configured on the server.</p>
        </div>
      )}
      {unavailable && plan === 'free' && (
        <div className="flex gap-3 rounded-2xl border border-cream-300 bg-cream-50 px-5 py-4 text-sm text-ink-700">
          <Clock className="size-5 shrink-0 text-ink-400" />
          <p><strong>PetPocket Plus is coming soon.</strong> Upgrades aren't open yet. Everything in the Free plan works as usual.</p>
        </div>
      )}
      {params.get('reason') === 'pets' && plan === 'free' && <p className="rounded-2xl bg-lav-50 text-lav-600 px-5 py-3 text-sm">The Free plan includes one pet. Upgrade to add more.</p>}

      <section className="card p-6 sm:p-7 grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <p className="text-sm text-ink-500">Current plan</p>
          <div className="mt-1 flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-semibold">{plan === 'plus' ? 'PetPocket Plus' : 'Free'}</h2>
            {plan === 'plus' && <Badge tone={sub.cancelAtPeriodEnd ? 'honey' : 'sage'}>{sub.cancelAtPeriodEnd ? 'Cancels at period end' : sub.status === 'past_due' ? 'Payment issue' : 'Active'}</Badge>}
            {sub.provider === 'demo' && plan === 'plus' && <Badge tone="honey">Demo</Badge>}
          </div>
          <p className="mt-1 text-ink-500 text-[15px]">
            {plan === 'plus'
              ? sub.currentPeriodEnd && (sub.cancelAtPeriodEnd ? `You'll keep Plus until ${dateLong(sub.currentPeriodEnd)}, then move to Free.` : `${demo ? 'Demo period' : 'Renews'} ${dateLong(sub.currentPeriodEnd)} · €2.99/month`)
              : `Using ${billing.usage.pets} of ${billing.limits.freePets} pet · ${billing.usage.activeReminders} of ${billing.limits.freeActiveReminders} active reminders`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {plan === 'free' && <Button onClick={upgrade} loading={busy === 'up'} disabled={unavailable}>{unavailable ? 'Plus coming soon' : 'Upgrade to Plus'}</Button>}
          {plan === 'plus' && !sub.cancelAtPeriodEnd && <Button variant="secondary" onClick={() => setConfirmCancel(true)}>Cancel subscription</Button>}
          {plan === 'plus' && sub.cancelAtPeriodEnd && <Button onClick={() => run('resume', () => api.post('/billing/resume'), 'Your subscription will continue')} loading={busy === 'resume'}>Keep Plus</Button>}
          {!demo && sub.provider === 'stripe' && <Button variant="ghost" icon={ExternalLink} onClick={() => run('portal', () => api.post('/billing/portal'))} loading={busy === 'portal'}>Payment methods & invoices</Button>}
          {demo && plan === 'plus' && <Button variant="ghost" onClick={() => run('down', () => api.post('/billing/demo/downgrade'), 'Returned to the Free plan (demo)')} loading={busy === 'down'}>End demo now</Button>}
        </div>
      </section>

      <PricingCards current={plan} onUpgrade={plan === 'free' && !unavailable ? upgrade : undefined} upgrading={busy === 'up'}
        ctaPlus={<Button className="w-full" disabled>Coming soon</Button>}
        ctaFree={<Button variant="secondary" className="w-full" onClick={() => setConfirmCancel(true)} disabled={sub.cancelAtPeriodEnd}>{sub.cancelAtPeriodEnd ? 'Switching at period end' : 'Switch to Free'}</Button>} />

      <section className="card p-6">
        <h2 className="text-lg font-semibold mb-3">Billing history</h2>
        {billing.history.length === 0 ? <EmptyState compact icon={Receipt} title="No billing history">Invoices and plan changes will appear here.</EmptyState> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-ink-400"><th className="font-medium py-2 pr-4">Date</th><th className="font-medium py-2 pr-4">Description</th><th className="font-medium py-2 pr-4">Amount</th><th className="font-medium py-2">Status</th></tr></thead>
              <tbody className="divide-y divide-cream-200">
                {billing.history.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 pr-4 whitespace-nowrap">{dateShort(h.createdAt)}</td>
                    <td className="py-3 pr-4">{h.description}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{money(h.amountCents, h.currency)}</td>
                    <td className="py-3"><Badge tone={h.status === 'paid' ? 'sage' : h.status === 'failed' ? 'clay' : 'honey'}>{h.status === 'demo' ? 'Demo · not charged' : h.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog open={confirmCancel} onClose={() => setConfirmCancel(false)} title="Cancel PetPocket Plus?" confirmLabel="Cancel subscription"
        description="You'll keep Plus features until the end of the current period. After that, you can still view everything, but adding more pets, documents and sharing will need Plus."
        onConfirm={() => run('cancel', () => api.post('/billing/cancel'), 'Your subscription will end at the period end')} />
    </div>
  );
}
