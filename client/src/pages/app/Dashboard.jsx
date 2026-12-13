import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Plus, CalendarPlus, FileUp, UserPlus, PawPrint, CalendarClock, Activity as ActivityIcon, ChevronRight, Mail, AlertCircle } from 'lucide-react';
import { useApi } from '../../lib/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePlan } from '../../context/PlanContext.jsx';
import { Button, EmptyState, ErrorState, Skeleton, PetAvatar, Badge } from '../../components/ui';
import { ReminderForm } from '../../components/ReminderForm.jsx';
import { CategoryIcon } from '../../components/ReminderRow.jsx';
import { greeting, petAge, SPECIES, dayLabel, timeLabel, relative } from '../../lib/format.js';

const MESSAGES = [
  'Here’s what’s coming up for your pets.',
  'A little organization goes a long way.',
  'Everything your pets need, in one place.',
];

function PetCard({ pet }) {
  const soon = pet.nextReminder && new Date(pet.nextReminder.scheduledAt) - Date.now() < 3 * 86400_000;
  return (
    <Link to={`/app/pets/${pet.id}`} className="card p-4 flex items-center gap-4 sm:flex-col sm:items-start transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] group">
      <div className="relative">
        <PetAvatar pet={pet} size="md" />
        {soon && <span className="absolute -top-1 -right-1 size-3 rounded-full bg-honey-600 ring-[3px] ring-white" title="Reminder due soon" />}
      </div>
      <div className="min-w-0 flex-1 w-full">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-lg truncate">{pet.name}</p>
          {pet.role !== 'owner' && <Badge tone="lav">Shared</Badge>}
        </div>
        <p className="text-sm text-ink-500 truncate">{[pet.breed || SPECIES[pet.species], petAge(pet.birthDate, pet.birthDateApproximate)].filter(Boolean).join(' · ')}</p>
        <p className={`mt-2 text-xs flex items-center gap-1.5 ${pet.nextReminder ? 'text-ink-700' : 'text-ink-400'}`}>
          <CalendarClock className="size-3.5 shrink-0" />
          <span className="truncate">{pet.nextReminder ? `${pet.nextReminder.title} · ${dayLabel(pet.nextReminder.scheduledAt)}` : 'No upcoming reminders'}</span>
        </p>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { plan } = usePlan();
  const nav = useNavigate();
  const { data, error, loading, reload } = useApi('/dashboard');
  const [remOpen, setRemOpen] = useState(false);
  const now = new Date();
  const msg = MESSAGES[now.getDate() % MESSAGES.length];

  const ownedCount = data?.pets.filter((p) => p.role === 'owner').length ?? 0;
  const editablePets = data?.pets.filter((p) => p.role !== 'viewer') ?? [];
  const actions = [
    { label: 'Add a pet', icon: Plus, onClick: () => nav(plan === 'free' && ownedCount >= 1 ? '/app/billing?reason=pets' : '/app/pets/new') },
    { label: 'Create reminder', icon: CalendarPlus, onClick: () => setRemOpen(true) },
    { label: 'Upload document', icon: FileUp, onClick: () => nav('/app/documents?upload=1') },
    { label: 'Invite family', icon: UserPlus, onClick: () => nav('/app/sharing?invite=1') },
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4">
        <div>
          <p className="text-sm text-ink-400">{format(now, 'EEEE, d MMMM yyyy')}</p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-semibold">{greeting(now)}, {user.firstName}</h1>
          <p className="mt-1.5 text-ink-500">{msg}</p>
        </div>
      </section>

      {data?.pendingInvitations > 0 && (
        <Link to="/app/sharing" className="flex items-center gap-3 rounded-2xl bg-lav-50 border border-lav-200 px-5 py-4 hover:shadow-[var(--shadow-soft)] transition">
          <Mail className="size-5 text-lav-600" />
          <p className="flex-1 text-[15px]">You have <strong>{data.pendingInvitations}</strong> pending invitation{data.pendingInvitations > 1 ? 's' : ''} to help care for a pet.</p>
          <ChevronRight className="size-4 text-ink-400" />
        </Link>
      )}

      <section aria-label="Quick actions" className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {actions.map((a) => (
          <button key={a.label} onClick={a.onClick} className="card px-4 py-4 flex items-center gap-3 text-left hover:border-sage-300 hover:shadow-[var(--shadow-lift)] transition group">
            <span className="grid place-items-center size-10 rounded-xl bg-sage-50 text-sage-700 group-hover:bg-sage-100 transition"><a.icon className="size-[18px]" strokeWidth={1.8} /></span>
            <span className="text-[15px] font-medium">{a.label}</span>
          </button>
        ))}
      </section>

      {error ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Your pets</h2>
              {data?.pets.length > 0 && <Link to="/app/pets" className="text-sm link">View all</Link>}
            </div>
            {loading ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div>
            ) : data.pets.length === 0 ? (
              <div className="card"><EmptyState icon={PawPrint} title="No pets yet" action={<Button to="/app/pets/new" icon={Plus}>Add your first pet</Button>}>Create a profile to start tracking appointments, routines and care notes.</EmptyState></div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{data.pets.map((p) => <PetCard key={p.id} pet={p} />)}</div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] items-start">
            <section className="card p-5 sm:p-6">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xl font-semibold">Upcoming reminders</h2>
                <Link to="/app/reminders" className="text-sm link">See all</Link>
              </div>
              {loading ? <div className="space-y-3 mt-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div> : (
                <>
                  {data.overdue.length > 0 && (
                    <div className="mt-3 rounded-xl bg-clay-50 px-4 py-3 flex items-center gap-2 text-sm text-clay-600">
                      <AlertCircle className="size-4" />{data.overdue.length} overdue — <Link to="/app/reminders?status=past" className="underline font-medium">review</Link>
                    </div>
                  )}
                  {data.upcoming.length === 0 ? (
                    <EmptyState compact icon={CalendarClock} title="Nothing scheduled" action={data.pets.length > 0 && <Button variant="soft" size="sm" icon={CalendarPlus} onClick={() => setRemOpen(true)}>Create a reminder</Button>}>
                      Vet visits, vaccinations, grooming and medication reminders will appear here.
                    </EmptyState>
                  ) : (
                    <ul className="divide-y divide-cream-200">
                      {data.upcoming.map((r) => (
                        <li key={r.id} className="flex items-center gap-3 py-3">
                          <CategoryIcon category={r.category} />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium truncate">{r.title}</p>
                            <p className="text-sm text-ink-500">{r.petName}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium">{dayLabel(r.scheduledAt)}</p>
                            <p className="text-xs text-ink-400">{timeLabel(r.scheduledAt)}</p>
                          </div>
                          <Badge tone={new Date(r.scheduledAt) - Date.now() < 86400_000 ? 'honey' : 'neutral'} className="hidden sm:inline-flex">{new Date(r.scheduledAt) - Date.now() < 86400_000 ? 'Due soon' : 'Scheduled'}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="text-xl font-semibold mb-2">Recent activity</h2>
              {loading ? <div className="space-y-3 mt-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9" />)}</div> : data.activity.length === 0 ? (
                <EmptyState compact icon={ActivityIcon} title="No activity yet">Changes to pets, reminders, documents and sharing will show up here.</EmptyState>
              ) : (
                <ol className="relative mt-3 space-y-4 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-cream-300">
                  {data.activity.map((a) => (
                    <li key={a.id} className="relative pl-6">
                      <span className="absolute left-0 top-1.5 size-[11px] rounded-full bg-white border-2 border-sage-400" />
                      <p className="text-sm leading-snug">{a.description}</p>
                      <p className="text-xs text-ink-400 mt-0.5">{a.actorName} · {relative(a.createdAt)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </>
      )}

      {data && <ReminderForm open={remOpen} onClose={() => setRemOpen(false)} pets={editablePets} onSaved={reload} />}
    </div>
  );
}
