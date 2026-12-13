import { CalendarCheck2, FolderLock, Users, HeartHandshake, ArrowRight, PawPrint, Bell, Check, Syringe, Scissors, Stethoscope, Pill, ChevronDown } from 'lucide-react';
import { Button } from '../../components/ui';
import { PricingCards } from '../../components/PricingCards.jsx';
import { LogoMark } from '../../components/Logo.jsx';

function DashboardMockup() {
  const pets = [
    { name: 'Biscuit', meta: 'Golden Retriever · 4 yrs', tone: 'bg-honey-100', dot: true },
    { name: 'Luna', meta: 'British Shorthair · 2 yrs', tone: 'bg-lav-100' },
    { name: 'Pepper', meta: 'Mixed breed · 9 mo', tone: 'bg-sage-100' },
  ];
  const rems = [
    { icon: Syringe, t: 'Annual vaccinations', p: 'Biscuit', d: 'Tomorrow · 10:30', tone: 'text-lav-600 bg-lav-50' },
    { icon: Pill, t: 'Flea & tick tablet', p: 'Luna', d: 'Thu · 08:00', tone: 'text-clay-600 bg-clay-50' },
    { icon: Scissors, t: 'Grooming at Fur & Co.', p: 'Pepper', d: 'Sat · 14:00', tone: 'text-honey-600 bg-honey-50' },
    { icon: Stethoscope, t: 'Dental check-up', p: 'Biscuit', d: '24 Mar · 09:15', tone: 'text-sage-700 bg-sage-50' },
  ];
  return (
    <div className="relative rounded-[1.75rem] border border-cream-300 bg-cream-50 shadow-[0_30px_80px_-30px_rgb(38_37_31/0.25)] overflow-hidden" aria-label="Preview of the PetPocket dashboard" role="img">
      <div className="flex items-center gap-1.5 px-4 h-10 border-b border-cream-300/70 bg-white/60">
        <span className="size-2.5 rounded-full bg-cream-400" /><span className="size-2.5 rounded-full bg-cream-400" /><span className="size-2.5 rounded-full bg-cream-400" />
      </div>
      <div className="flex">
        <div className="hidden sm:flex w-44 shrink-0 flex-col gap-1 p-4 border-r border-cream-300/60">
          <div className="flex items-center gap-2 font-display font-semibold mb-5"><LogoMark className="size-6" />PetPocket</div>
          {['Dashboard', 'Pets', 'Reminders', 'Documents', 'Sharing'].map((x, i) => (
            <div key={x} className={`h-8 px-2.5 rounded-lg text-[13px] flex items-center ${i === 0 ? 'bg-white shadow-[var(--shadow-soft)] font-medium' : 'text-ink-400'}`}>{x}</div>
          ))}
        </div>
        <div className="flex-1 p-5 sm:p-6 min-w-0">
          <p className="text-xs text-ink-400">Tuesday, 14 March</p>
          <p className="font-display text-xl sm:text-2xl font-semibold mt-0.5">Good morning, Emma</p>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mt-5">
            {pets.map((p) => (
              <div key={p.name} className="rounded-2xl bg-white border border-cream-300/70 p-3">
                <div className={`relative size-9 sm:size-11 rounded-xl ${p.tone} grid place-items-center`}>
                  <PawPrint className="size-4 text-ink-500/60" />
                  {p.dot && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-honey-600 ring-2 ring-white" />}
                </div>
                <p className="mt-2.5 text-[13px] font-semibold">{p.name}</p>
                <p className="text-[11px] text-ink-400 truncate">{p.meta}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl bg-white border border-cream-300/70 p-3 sm:p-4">
            <p className="text-[13px] font-semibold mb-2">Upcoming</p>
            <div className="divide-y divide-cream-200">
              {rems.map((r) => (
                <div key={r.t} className="flex items-center gap-3 py-2">
                  <span className={`size-7 rounded-lg grid place-items-center ${r.tone}`}><r.icon className="size-3.5" /></span>
                  <div className="min-w-0 flex-1"><p className="text-[12.5px] font-medium truncate">{r.t}</p><p className="text-[11px] text-ink-400">{r.p}</p></div>
                  <span className="text-[11px] text-ink-500 whitespace-nowrap">{r.d}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const BENEFITS = [
  { icon: CalendarCheck2, title: 'Never forget important appointments', body: 'Vet visits, vaccinations, grooming and daily medication — with repeating reminders and a clear calendar.', tone: 'bg-sage-50 text-sage-700' },
  { icon: FolderLock, title: 'Keep pet documents organized', body: 'Vaccination records, invoices and insurance papers stored privately, sorted by pet and easy to find.', tone: 'bg-lav-50 text-lav-600' },
  { icon: Users, title: 'Share care information with family', body: 'Invite your partner or family as viewers or editors, pet by pet. Everyone sees the same plan.', tone: 'bg-honey-50 text-honey-600' },
  { icon: HeartHandshake, title: 'Make pet sitting easier', body: 'Send a sitter one tidy page with feeding, care notes and emergency contacts — on a link that expires.', tone: 'bg-clay-50 text-clay-600' },
];

const STEPS = [
  { title: "Create your pet's profile", body: 'Add a photo, breed, birthday, diet, allergies and your vet — in about two minutes.' },
  { title: 'Organize care information', body: 'Keep routines, notes and important documents in one calm, searchable place.' },
  { title: 'Set reminders and share access', body: 'Schedule what matters, then bring in family or a sitter with exactly the access they need.' },
];

const FAQ = [
  { q: 'Is PetPocket free?', a: 'Yes. The Free plan covers one pet with a full profile, up to five active reminders and the dashboard. PetPocket Plus (€2.99/month) adds unlimited pets and reminders, documents, family sharing and pet-sitter pages.' },
  { q: 'Who can see my pet information?', a: 'Only you, unless you choose to share. Family members only see the pets you invite them to, with the permission level you pick. Documents always stay private to you.' },
  { q: 'How do pet-sitter links work?', a: 'You choose which pets to include and when the link expires (up to 90 days). The sitter sees a read-only care summary — no documents, no account details. You can revoke a link at any time.' },
  { q: 'Can I cancel PetPocket Plus anytime?', a: "Yes. You keep Plus until the end of the billing period, then move to the Free plan. Your data isn't deleted." },
  { q: 'Can I export or delete my data?', a: 'Yes. From Settings you can download your information as a file or permanently delete your account and everything in it.' },
  { q: 'Does it work on my phone?', a: 'PetPocket is designed mobile-first and works in any modern browser on phone, tablet and desktop.' },
];

export default function Landing() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[38rem] -z-10 bg-[radial-gradient(60%_50%_at_70%_20%,var(--color-sage-100),transparent_70%),radial-gradient(40%_40%_at_15%_30%,var(--color-lav-50),transparent_70%)]" />
        <div className="mx-auto max-w-6xl px-5 pt-16 sm:pt-24 pb-16 grid lg:grid-cols-[1fr_1.15fr] gap-14 items-center">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-cream-300 px-3 py-1 text-xs font-medium text-ink-500"><span className="size-1.5 rounded-full bg-sage-500" />The calm way to manage pet care</span>
            <h1 className="mt-5 text-[2.6rem] sm:text-6xl font-semibold leading-[1.05] text-balance">Better organized pet care starts here.</h1>
            <p className="mt-5 text-lg text-ink-500 leading-relaxed max-w-lg text-pretty">Keep your pet's important information, appointments and care routines together in one simple place.</p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Button to="/signup" size="lg">Get Started Free <ArrowRight className="size-4" /></Button>
              <Button href="#features" size="lg" variant="secondary">Explore Features</Button>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-500">
              {['Free for one pet', 'No card required', 'Private by default'].map((x) => <li key={x} className="flex items-center gap-1.5"><Check className="size-4 text-sage-600" />{x}</li>)}
            </ul>
          </div>
          <div className="animate-fade-up [animation-delay:120ms] relative">
            <DashboardMockup />
            <div className="hidden sm:flex absolute -bottom-6 -left-6 items-center gap-3 rounded-2xl bg-white border border-cream-300 shadow-[var(--shadow-lift)] px-4 py-3">
              <span className="grid place-items-center size-9 rounded-xl bg-sage-50 text-sage-700"><Bell className="size-4" /></span>
              <div><p className="text-sm font-medium">Reminder sent to Tom</p><p className="text-xs text-ink-400">Luna's tablet · 08:00</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section id="features" className="scroll-mt-20 mx-auto max-w-6xl px-5 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-sage-700">Why PetPocket</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-semibold text-balance">One home for everything your pet needs.</h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {BENEFITS.map((b) => (
            <div key={b.title} className="card p-7 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
              <span className={`grid place-items-center size-11 rounded-2xl ${b.tone}`}><b.icon className="size-5" strokeWidth={1.7} /></span>
              <h3 className="mt-5 text-xl font-semibold">{b.title}</h3>
              <p className="mt-2 text-ink-500 leading-relaxed">{b.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 bg-cream-50 border-y border-cream-300/60">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-sage-700">How it works</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-semibold">Set up in minutes. Calm for years.</h2>
          </div>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="font-display text-5xl font-semibold text-sage-200">0{i + 1}</span>
                <h3 className="mt-3 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-ink-500 leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-20 mx-auto max-w-6xl px-5 py-20">
        <div className="text-center max-w-xl mx-auto mb-12">
          <p className="text-sm font-semibold text-sage-700">Pricing</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-semibold">Simple, honest pricing.</h2>
          <p className="mt-3 text-ink-500">Start free. Upgrade when your household grows.</p>
        </div>
        <PricingCards
          ctaFree={<Button to="/signup" variant="secondary" className="w-full">Start for free</Button>}
          ctaPlus={<Button to="/signup?plan=plus" className="w-full">Get PetPocket Plus</Button>}
        />
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 mx-auto max-w-3xl px-5 pb-24">
        <h2 className="text-3xl sm:text-4xl font-semibold text-center">Questions, answered.</h2>
        <div className="mt-10 card divide-y divide-cream-300/70">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-6 py-5">
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-medium text-[17px] [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown className="size-5 text-ink-400 transition-transform group-open:rotate-180 shrink-0" />
              </summary>
              <p className="mt-3 text-ink-500 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-16 rounded-[2rem] bg-sage-600 text-white px-8 py-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(50%_80%_at_80%_0%,rgb(255_255_255/0.14),transparent)]" />
          <h2 className="relative text-3xl font-semibold">Give your pet's care a home.</h2>
          <p className="relative mt-2 text-sage-100">Free for one pet. Ready in two minutes.</p>
          <Button to="/signup" size="lg" variant="secondary" className="relative mt-7 !text-sage-700">Get Started Free</Button>
        </div>
      </section>
    </>
  );
}
