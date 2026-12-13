import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, PawPrint, Search } from 'lucide-react';
import { useApi } from '../../lib/useApi.js';
import { usePlan } from '../../context/PlanContext.jsx';
import { Button, EmptyState, ErrorState, Skeleton, PetAvatar, Badge, Segmented } from '../../components/ui';
import { UpgradeNotice } from '../../components/UpgradeNotice.jsx';
import { petAge, SPECIES, dayLabel } from '../../lib/format.js';
import { PageHeader } from '../../components/PageHeader.jsx';

export default function Pets() {
  const { data, error, loading, reload } = useApi('/pets');
  const { plan } = usePlan();
  const [q, setQ] = useState('');
  const [species, setSpecies] = useState('all');
  const pets = (data?.pets ?? []).filter((p) => (species === 'all' || p.species === species) && p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const owned = data?.pets.filter((p) => p.role === 'owner').length ?? 0;
  const atLimit = plan === 'free' && owned >= 1;

  return (
    <div className="animate-fade-up">
      <PageHeader title="Pets" description="Profiles, care notes and contacts for every pet." actions={!atLimit && <Button to="/app/pets/new" icon={Plus}>Add pet</Button>} />
      {atLimit && data && <div className="mb-6"><UpgradeNotice title="Add more pets with Plus">The Free plan includes one pet. Upgrade to PetPocket Plus to add your whole household.</UpgradeNotice></div>}
      {data?.pets.length > 1 && (
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-400" />
            <input className="input pl-10" placeholder="Search pets" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search pets" />
          </div>
          <Segmented value={species} onChange={setSpecies} label="Filter by type" options={[{ value: 'all', label: 'All' }, { value: 'dog', label: 'Dogs' }, { value: 'cat', label: 'Cats' }, { value: 'other', label: 'Other' }]} />
        </div>
      )}
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-44" />)}</div>
      ) : data.pets.length === 0 ? (
        <div className="card"><EmptyState icon={PawPrint} title="Add your first pet" action={<Button to="/app/pets/new" icon={Plus}>Add pet</Button>}>A profile keeps breed, birthday, diet, allergies and vet details in one place.</EmptyState></div>
      ) : pets.length === 0 ? (
        <p className="text-ink-500 py-10 text-center">No pets match your search.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pets.map((p) => (
            <Link key={p.id} to={`/app/pets/${p.id}`} className="card p-5 flex gap-4 items-start transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
              <PetAvatar pet={p} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-display font-semibold text-xl truncate">{p.name}</p>
                  {p.role !== 'owner' && <Badge tone="lav">{p.role === 'editor' ? 'Shared · editor' : 'Shared · viewer'}</Badge>}
                </div>
                <p className="text-sm text-ink-500">{[SPECIES[p.species], p.breed].filter(Boolean).join(' · ')}</p>
                <p className="text-sm text-ink-500">{petAge(p.birthDate, p.birthDateApproximate) || 'Age not set'}</p>
                <p className="mt-3 text-xs text-ink-400 truncate">{p.nextReminder ? `Next: ${p.nextReminder.title} · ${dayLabel(p.nextReminder.scheduledAt)}` : 'No upcoming reminders'}</p>
                {p.role !== 'owner' && <p className="text-xs text-ink-400 mt-0.5">Owned by {p.ownerName}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
