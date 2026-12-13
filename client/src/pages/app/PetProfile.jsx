import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, CalendarPlus, Phone, Stethoscope, Siren, UtensilsCrossed, AlertTriangle, ClipboardList, Cake, Scale, FileText, Users, CalendarClock, MapPin } from 'lucide-react';
import { useApi } from '../../lib/useApi.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { usePlan } from '../../context/PlanContext.jsx';
import { Button, PageLoader, ErrorState, PetAvatar, Badge, ConfirmDialog, EmptyState } from '../../components/ui';
import { ReminderForm } from '../../components/ReminderForm.jsx';
import { ReminderRow } from '../../components/ReminderRow.jsx';
import { petAge, SPECIES, dateLong, DOC_CATEGORIES } from '../../lib/format.js';

function Info({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3">
      <span className="grid place-items-center size-9 rounded-xl bg-cream-200/70 text-ink-500 shrink-0"><Icon className="size-4" strokeWidth={1.8} /></span>
      <div className="min-w-0"><p className="text-xs text-ink-400">{label}</p><div className="text-[15px] break-words">{children || <span className="text-ink-300">Not set</span>}</div></div>
    </div>
  );
}

function TextBlock({ icon: Icon, title, text, tone = 'sage' }) {
  const t = { sage: 'text-sage-700 bg-sage-50', clay: 'text-clay-600 bg-clay-50', lav: 'text-lav-600 bg-lav-50' }[tone];
  return (
    <div>
      <p className="flex items-center gap-2 text-sm font-semibold"><span className={`grid place-items-center size-7 rounded-lg ${t}`}><Icon className="size-3.5" /></span>{title}</p>
      <p className={`mt-2 text-[15px] leading-relaxed whitespace-pre-line ${text ? 'text-ink-700' : 'text-ink-300'}`}>{text || 'Nothing added yet.'}</p>
    </div>
  );
}

export default function PetProfile() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { reload: reloadPlan } = usePlan();
  const { data, error, loading, reload } = useApi(`/pets/${id}`);
  const rems = useApi(`/reminders?pet=${id}&status=upcoming&limit=20`);
  const isOwner = data?.pet.role === 'owner';
  const docs = useApi(`/documents?pet=${id}`, { skip: !isOwner });
  const [remOpen, setRemOpen] = useState(false);
  const [editRem, setEditRem] = useState(null);
  const [delRem, setDelRem] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (loading) return <PageLoader />;
  if (error) return <div className="pt-6">{error.status === 404 ? <div className="card"><EmptyState title="Pet not found">This pet doesn't exist or isn't shared with you. <Link to="/app/pets" className="link">Back to pets</Link></EmptyState></div> : <ErrorState error={error} onRetry={reload} />}</div>;

  const pet = data.pet;
  const canEdit = pet.role !== 'viewer';
  const age = petAge(pet.birthDate, pet.birthDateApproximate);

  const toggle = async (r) => {
    try {
      const res = await api.post(`/reminders/${r.id}/complete`, { completed: !r.completed });
      toast.success(res.next ? 'Done — next one scheduled' : r.completed ? 'Marked as not done' : 'Marked as done');
      rems.reload();
    } catch (e) { toast.error(e.message); }
  };

  const deletePet = async () => {
    try {
      await api.del(`/pets/${pet.id}`);
      toast.success(`${pet.name}'s profile was deleted`);
      reloadPlan();
      nav('/app/pets');
    } catch (e) { toast.error(e.message); throw e; }
  };

  return (
    <div className="animate-fade-up space-y-6 pb-8">
      <div className="pt-4"><Link to="/app/pets" className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900"><ArrowLeft className="size-4" />Pets</Link></div>

      <header className="card p-6 sm:p-8 flex flex-col sm:flex-row gap-6 sm:items-center relative overflow-hidden">
        <div className="absolute inset-0 -z-0 bg-[radial-gradient(40%_80%_at_100%_0%,var(--color-sage-50),transparent)]" />
        <PetAvatar pet={pet} size="xl" className="relative" />
        <div className="relative flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-4xl font-semibold">{pet.name}</h1>
            {!isOwner && <Badge tone="lav">Shared with you · {pet.role}</Badge>}
          </div>
          <p className="mt-1 text-ink-500">{[SPECIES[pet.species], pet.breed, age].filter(Boolean).join(' · ')}</p>
          {!isOwner && <p className="text-sm text-ink-400 mt-1">Owned by {pet.ownerName}</p>}
          {pet.description && <p className="mt-3 text-[15px] text-ink-700 max-w-2xl leading-relaxed">{pet.description}</p>}
        </div>
        <div className="relative flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
          {canEdit && <Button icon={CalendarPlus} onClick={() => setRemOpen(true)}>Add reminder</Button>}
          {canEdit && <Button variant="secondary" icon={Pencil} to={`/app/pets/${pet.id}/edit`}>Edit profile</Button>}
          {isOwner && <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirmDelete(true)}>Delete</Button>}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="text-lg font-semibold mb-5">Details</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Info icon={Cake} label={pet.birthDateApproximate ? 'Born (approx.)' : 'Born'}>{pet.birthDate && `${dateLong(pet.birthDate)}`}</Info>
              <Info icon={Scale} label="Weight">{pet.weightKg && `${pet.weightKg} kg`}</Info>
              <Info icon={ClipboardList} label="Gender">{pet.gender && pet.gender[0].toUpperCase() + pet.gender.slice(1)}</Info>
              <Info icon={ClipboardList} label="Breed">{pet.breed}</Info>
            </div>
          </section>
          <section className="card p-6">
            <h2 className="text-lg font-semibold mb-5">Contacts</h2>
            <div className="grid gap-5">
              <Info icon={Siren} label="Emergency contact">
                {pet.emergencyContactName || pet.emergencyContactPhone ? <>{pet.emergencyContactName}{pet.emergencyContactPhone && <a href={`tel:${pet.emergencyContactPhone}`} className="block link"><Phone className="inline size-3.5 mr-1" />{pet.emergencyContactPhone}</a>}</> : null}
              </Info>
              <Info icon={Stethoscope} label="Veterinarian">
                {pet.vetName || pet.vetClinic || pet.vetPhone ? <>
                  {[pet.vetName, pet.vetClinic].filter(Boolean).join(' · ')}
                  {pet.vetPhone && <a href={`tel:${pet.vetPhone}`} className="block link"><Phone className="inline size-3.5 mr-1" />{pet.vetPhone}</a>}
                  {pet.vetAddress && <span className="block text-sm text-ink-500"><MapPin className="inline size-3.5 mr-1" />{pet.vetAddress}</span>}
                </> : null}
              </Info>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-6 grid gap-6">
            <h2 className="text-lg font-semibold -mb-1">Care</h2>
            <TextBlock icon={UtensilsCrossed} title="Diet" text={pet.dietaryNotes} />
            <TextBlock icon={AlertTriangle} title="Allergies" text={pet.allergies} tone="clay" />
            <TextBlock icon={ClipboardList} title="Care instructions" text={pet.careInstructions} tone="lav" />
          </section>

          <section className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Upcoming reminders</h2>
              <Link to={`/app/reminders?pet=${pet.id}`} className="text-sm link">All reminders</Link>
            </div>
            {rems.loading ? <p className="py-6 text-sm text-ink-400">Loading…</p> : rems.data?.reminders.length ? (
              <ul className="divide-y divide-cream-200 mt-2">
                {rems.data.reminders.map((r) => <ReminderRow key={r.id} r={r} showPet={false} canEdit={canEdit} onToggle={toggle} onEdit={setEditRem} onDelete={setDelRem} />)}
              </ul>
            ) : <EmptyState compact icon={CalendarClock} title="No upcoming reminders" action={canEdit && <Button variant="soft" size="sm" icon={CalendarPlus} onClick={() => setRemOpen(true)}>Add reminder</Button>} />}
          </section>

          {isOwner && (
            <section className="card p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Documents</h2>
                <Link to={`/app/documents?pet=${pet.id}`} className="text-sm link">Manage</Link>
              </div>
              {docs.data?.documents.length ? (
                <ul className="mt-3 divide-y divide-cream-200">
                  {docs.data.documents.slice(0, 5).map((d) => (
                    <li key={d.id} className="py-2.5 flex items-center gap-3">
                      <FileText className="size-4 text-ink-400" />
                      <a href={d.fileUrl} target="_blank" rel="noreferrer" className="flex-1 truncate text-[15px] hover:underline">{d.title}</a>
                      <span className="text-xs text-ink-400">{DOC_CATEGORIES[d.category]}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-sm text-ink-400">No documents for {pet.name} yet. Documents are private to you.</p>}
              <p className="mt-4 text-xs text-ink-400 flex items-center gap-1.5"><Users className="size-3.5" /><Link to="/app/sharing" className="hover:underline">Manage who can see {pet.name}</Link></p>
            </section>
          )}
        </div>
      </div>

      <ReminderForm open={remOpen || !!editRem} onClose={() => { setRemOpen(false); setEditRem(null); }} reminder={editRem} pets={[pet]} defaultPetId={pet.id} onSaved={() => { rems.reload(); reload(); }} />
      <ConfirmDialog open={!!delRem} onClose={() => setDelRem(null)} title="Delete reminder?" description={`"${delRem?.title}" will be permanently deleted.`}
        onConfirm={async () => { try { await api.del(`/reminders/${delRem.id}`); toast.success('Reminder deleted'); rems.reload(); } catch (e) { toast.error(e.message); throw e; } }} />
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title={`Delete ${pet.name}?`} confirmLabel="Delete profile"
        description={`This permanently deletes ${pet.name}'s profile, reminders, documents and shared access. This can't be undone.`} onConfirm={deletePet} />
    </div>
  );
}
