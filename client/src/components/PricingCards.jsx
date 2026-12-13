import { Check, Minus, Sparkles } from 'lucide-react';
import { Button } from './ui';

export const FREE_FEATURES = ['1 pet', 'Full pet profile with care & vet info', 'Up to 5 active reminders', 'Calendar view & dashboard', 'In-app and email reminders'];
export const FREE_MISSING = ['Document organizer', 'Family sharing', 'Pet-sitter pages'];
export const PLUS_FEATURES = ['Unlimited pets', 'Unlimited reminders', 'Private document organizer', 'Family sharing with viewer & editor roles', 'Pet-sitter pages with expiring links', 'Everything in Free'];

export function PricingCards({ current, onUpgrade, upgrading, ctaFree, ctaPlus }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 max-w-4xl mx-auto">
      <div className="card p-7 flex flex-col">
        <p className="text-sm font-semibold text-ink-500">Free</p>
        <p className="mt-3 flex items-baseline gap-1"><span className="font-display text-4xl font-semibold">€0</span><span className="text-ink-400">/month</span></p>
        <p className="mt-2 text-[15px] text-ink-500">Everything you need for one pet.</p>
        <ul className="mt-6 space-y-3 text-[15px] flex-1">
          {FREE_FEATURES.map((f) => <li key={f} className="flex items-center gap-3"><Check className="size-4 text-sage-600 shrink-0" />{f}</li>)}
          {FREE_MISSING.map((f) => <li key={f} className="flex items-center gap-3 text-ink-300"><Minus className="size-4 shrink-0" /><span><span className="sr-only">Not included: </span>{f}</span></li>)}
        </ul>
        <div className="mt-7">
          {current === 'free' ? <Button variant="secondary" className="w-full" disabled>Your current plan</Button> : ctaFree}
        </div>
      </div>

      <div className="relative card p-7 flex flex-col border-sage-300 ring-4 ring-sage-100/70">
        <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-lav-100 text-lav-600 text-xs font-semibold px-3 py-1"><Sparkles className="size-3.5" />Most popular</span>
        <p className="text-sm font-semibold text-sage-700">PetPocket Plus</p>
        <p className="mt-3 flex items-baseline gap-1"><span className="font-display text-4xl font-semibold">€2.99</span><span className="text-ink-400">/month</span></p>
        <p className="mt-2 text-[15px] text-ink-500">For multi-pet homes and shared care.</p>
        <ul className="mt-6 space-y-3 text-[15px] flex-1">
          {PLUS_FEATURES.map((f) => <li key={f} className="flex items-center gap-3"><Check className="size-4 text-sage-600 shrink-0" />{f}</li>)}
        </ul>
        <div className="mt-7">
          {current === 'plus' ? <Button variant="soft" className="w-full" disabled>Your current plan</Button>
            : onUpgrade ? <Button className="w-full" onClick={onUpgrade} loading={upgrading}>Upgrade to Plus</Button>
            : ctaPlus}
        </div>
      </div>
    </div>
  );
}
