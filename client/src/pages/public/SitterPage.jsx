import { useParams } from 'react-router-dom';
import { Phone, Stethoscope, Siren, UtensilsCrossed, AlertTriangle, ClipboardList, CalendarClock, MapPin, LinkIcon, StickyNote } from 'lucide-react';
import { useApi } from '../../lib/useApi.js';
import { PageLoader, PetAvatar, EmptyState } from '../../components/ui';
import { LogoMark } from '../../components/Logo.jsx';
import { SPECIES, petAge, dayLabel, timeLabel, dateLong, REMINDER_CATEGORIES } from '../../lib/format.js';
import { CategoryIcon } from '../../components/ReminderRow.jsx';
import { useEffect } from 'react';

function Block({ icon: Icon, title, text, tone }) {
  if (!text) return null;
  return (
    <div className={`rounded-2xl p-4 ${tone}`}>
      <p className="flex items-center gap-2 text-sm font-semibold"><Icon className="size-4" />{title}</p>
      <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-line text-ink-700">{text}</p>
    </div>
  );
}

export default function SitterPage() {
  const { token } = useParams();
  const { data, error, loading } = useApi(`/public/sitter/${encodeURIComponent(token)}`);
  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
    return () => m.remove();
  }, []);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto max-w-3xl px-5 py-6 flex items-center gap-2 font-display font-semibold text-lg"><LogoMark className="size-7" />PetPocket <span className="font-sans text-sm font-normal text-ink-400 ml-1">· Sitter page</span></header>
      <main className="mx-auto max-w-3xl px-5 pb-16">
        {loading ? <PageLoader /> : error ? (
          <div className="card mt-6"><EmptyState icon={LinkIcon} title="This link isn't available">{error.status === 404 ? 'It may have expired or been revoked by the owner. Ask them for a new link.' : error.message}</EmptyState></div>
        ) : (
          <div className="animate-fade-up space-y-6">
            <div>
              <h1 className="text-3xl sm:text-4xl font-semibold">Care guide from {data.ownerFirstName}</h1>
              <p className="mt-1.5 text-ink-500">{data.label} · available until {dateLong(data.expiresAt)}</p>
            </div>
            {data.notes && <Block icon={StickyNote} title={`Notes from ${data.ownerFirstName}`} text={data.notes} tone="bg-lav-50 border border-lav-100" />}

            {data.pets.map((p) => {
              const appts = data.appointments.filter((a) => a.petId === p.id);
              return (
                <section key={p.id} className="card p-5 sm:p-7">
                  <div className="flex items-center gap-4">
                    <PetAvatar pet={p} size="lg" />
                    <div><h2 className="text-2xl font-semibold">{p.name}</h2><p className="text-ink-500">{[SPECIES[p.species], p.breed, petAge(p.birthDate)].filter(Boolean).join(' · ')}</p></div>
                  </div>
                  <div className="mt-6 grid gap-3">
                    <Block icon={UtensilsCrossed} title="Feeding" text={p.dietaryNotes} tone="bg-sage-50" />
                    <Block icon={AlertTriangle} title="Allergies" text={p.allergies} tone="bg-clay-50" />
                    <Block icon={ClipboardList} title="Care instructions" text={p.careInstructions} tone="bg-cream-200/60" />
                    {!p.dietaryNotes && !p.allergies && !p.careInstructions && <p className="text-sm text-ink-400">No care notes added.</p>}
                  </div>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {(p.emergencyContactName || p.emergencyContactPhone) && (
                      <div className="rounded-2xl border border-cream-300 p-4">
                        <p className="flex items-center gap-2 text-sm font-semibold"><Siren className="size-4 text-clay-500" />Emergency contact</p>
                        <p className="mt-1.5">{p.emergencyContactName}</p>
                        {p.emergencyContactPhone && <a href={`tel:${p.emergencyContactPhone}`} className="link inline-flex items-center gap-1.5 mt-0.5"><Phone className="size-3.5" />{p.emergencyContactPhone}</a>}
                      </div>
                    )}
                    {(p.vetName || p.vetClinic || p.vetPhone) && (
                      <div className="rounded-2xl border border-cream-300 p-4">
                        <p className="flex items-center gap-2 text-sm font-semibold"><Stethoscope className="size-4 text-sage-600" />Veterinarian</p>
                        <p className="mt-1.5">{[p.vetName, p.vetClinic].filter(Boolean).join(' · ')}</p>
                        {p.vetPhone && <a href={`tel:${p.vetPhone}`} className="link inline-flex items-center gap-1.5 mt-0.5"><Phone className="size-3.5" />{p.vetPhone}</a>}
                        {p.vetAddress && <p className="text-sm text-ink-500 mt-1 flex gap-1.5"><MapPin className="size-3.5 mt-0.5 shrink-0" />{p.vetAddress}</p>}
                      </div>
                    )}
                  </div>
                  {appts.length > 0 && (
                    <div className="mt-6">
                      <p className="flex items-center gap-2 text-sm font-semibold mb-1"><CalendarClock className="size-4" />Coming up</p>
                      <ul className="divide-y divide-cream-200">
                        {appts.map((a, i) => (
                          <li key={i} className="py-3 flex items-center gap-3">
                            <CategoryIcon category={a.category} className="size-9" />
                            <div className="flex-1 min-w-0"><p className="font-medium">{a.title}</p><p className="text-sm text-ink-500">{REMINDER_CATEGORIES[a.category]?.label}{a.description ? ` · ${a.description}` : ''}</p></div>
                            <div className="text-right text-sm"><p className="font-medium">{dayLabel(a.scheduledAt)}</p><p className="text-ink-400">{timeLabel(a.scheduledAt)}</p></div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              );
            })}
            <p className="text-center text-xs text-ink-400">Shared privately with you via PetPocket. Please don't forward this link.</p>
          </div>
        )}
      </main>
    </div>
  );
}
