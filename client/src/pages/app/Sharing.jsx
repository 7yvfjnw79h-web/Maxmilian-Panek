import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { UserPlus, Users, Mail, Check, X, Link2, Copy, ExternalLink, Ban, Trash2, Eye, Pencil, Clock, Inbox, HeartHandshake } from 'lucide-react';
import { useApi } from '../../lib/useApi.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { usePlan } from '../../context/PlanContext.jsx';
import { Button, EmptyState, ErrorState, Skeleton, Modal, ConfirmDialog, TextField, TextArea, Segmented, Badge, PetAvatar } from '../../components/ui';
import { PageHeader } from '../../components/PageHeader.jsx';
import { UpgradeNotice } from '../../components/UpgradeNotice.jsx';
import { relative, dateShort, SPECIES } from '../../lib/format.js';

function PetChecklist({ pets, value, onChange, error }) {
  return (
    <fieldset>
      <legend className="label">Pets</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {pets.map((p) => {
          const on = value.includes(p.id);
          return (
            <label key={p.id} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition ${on ? 'border-sage-400 bg-sage-50' : 'border-cream-300 bg-white hover:border-cream-400'}`}>
              <input type="checkbox" className="size-4 accent-sage-600" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== p.id) : [...value, p.id])} />
              <PetAvatar pet={p} size="xs" />
              <span className="text-[15px] font-medium truncate">{p.name}</span>
            </label>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-sm text-clay-600">{error}</p>}
    </fieldset>
  );
}

const PERMS = {
  viewer: { label: 'Viewer', body: 'Can view the pet profile and reminders. Cannot change anything.', icon: Eye },
  editor: { label: 'Editor', body: 'Can edit the pet profile and create, complete and manage reminders.', icon: Pencil },
};

// Modals mount their form only while open, so state always starts fresh.
const InviteModal = (props) => (props.open ? <InviteModalInner {...props} /> : null);
const SitterModal = (props) => (props.open ? <SitterModalInner {...props} /> : null);

function InviteModalInner({ open, onClose, pets, onSent }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({ email: '', petIds: pets.length === 1 ? [pets[0].id] : [], permission: 'viewer' }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errs.email = 'Enter a valid email address';
    if (!form.petIds.length) errs.petIds = 'Choose at least one pet';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api.post('/sharing/invitations', { ...form, email: form.email.trim() });
      toast.success(`Invitation sent to ${form.email.trim()}`);
      onSent(); onClose();
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Invite a family member" description="They'll see an invitation when they log in or sign up with this email."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="invite-form" loading={busy} icon={Mail}>Send invitation</Button></>}>
      <form id="invite-form" onSubmit={submit} className="space-y-5" noValidate>
        <TextField label="Email address" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} error={errors.email} placeholder="name@example.com" autoFocus />
        <PetChecklist pets={pets} value={form.petIds} onChange={(petIds) => setForm((f) => ({ ...f, petIds }))} error={errors.petIds} />
        <fieldset>
          <legend className="label">Permission</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.entries(PERMS).map(([k, v]) => (
              <label key={k} className={`rounded-xl border p-3.5 cursor-pointer transition ${form.permission === k ? 'border-sage-400 bg-sage-50' : 'border-cream-300 bg-white hover:border-cream-400'}`}>
                <span className="flex items-center gap-2 font-medium"><input type="radio" name="perm" className="accent-sage-600" checked={form.permission === k} onChange={() => setForm((f) => ({ ...f, permission: k }))} /><v.icon className="size-4 text-ink-500" />{v.label}</span>
                <span className="block mt-1 text-sm text-ink-500 leading-snug">{v.body}</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-400">Documents always stay private to you.</p>
        </fieldset>
      </form>
    </Modal>
  );
}

function SitterModalInner({ open, onClose, pets, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({ label: '', petIds: pets.map((p) => p.id), notes: '', appointmentsDays: '14', expiresAt: format(addDays(new Date(), 7), 'yyyy-MM-dd') }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.label.trim()) errs.label = 'Give this link a name, e.g. "Weekend with Sam"';
    if (!form.petIds.length) errs.petIds = 'Choose at least one pet';
    if (!form.expiresAt) errs.expiresAt = 'Choose an expiry date';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const expires = new Date(`${form.expiresAt}T23:59:00`);
      const { share } = await api.post('/sitter-shares', { ...form, label: form.label.trim(), appointmentsDays: Number(form.appointmentsDays), expiresAt: expires.toISOString() });
      setCreated(share);
      onCreated();
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(created.url); toast.success('Link copied'); } catch { toast.error('Copy failed — select the link and copy it manually.'); } };

  if (created) {
    return (
      <Modal open={open} onClose={onClose} title="Your sitter link is ready" footer={<Button onClick={onClose}>Done</Button>}>
        <p className="text-[15px] text-ink-500">Send this link to your sitter. For your security it's only shown once — you can always create a new one.</p>
        <div className="mt-4 flex gap-2">
          <input readOnly value={created.url} className="input font-mono text-sm" onFocus={(e) => e.target.select()} aria-label="Sitter link" />
          <Button variant="secondary" icon={Copy} onClick={copy} aria-label="Copy link">Copy</Button>
        </div>
        <a href={created.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm link"><ExternalLink className="size-3.5" />Preview the sitter page</a>
        <p className="mt-4 text-xs text-ink-400">Expires {dateShort(created.expiresAt)}. Read-only. No documents or account details are included.</p>
      </Modal>
    );
  }
  return (
    <Modal open={open} onClose={onClose} title="Create a pet-sitter page" description="A read-only care summary on a private link that expires."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="sitter-form" loading={busy} icon={Link2}>Create link</Button></>}>
      <form id="sitter-form" onSubmit={submit} className="space-y-5" noValidate>
        <TextField label="Name for this link" value={form.label || ''} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} error={errors.label} placeholder="e.g. Weekend with Sam" maxLength={80} autoFocus />
        <PetChecklist pets={pets} value={form.petIds || []} onChange={(petIds) => setForm((f) => ({ ...f, petIds }))} error={errors.petIds} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Link expires on" type="date" min={format(addDays(new Date(), 0), 'yyyy-MM-dd')} max={format(addDays(new Date(), 90), 'yyyy-MM-dd')} value={form.expiresAt || ''} onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))} error={errors.expiresAt} />
          <TextField label="Show appointments for the next" type="number" min="0" max="90" value={form.appointmentsDays || ''} onChange={(e) => setForm((f) => ({ ...f, appointmentsDays: e.target.value }))} hint="Days (0 to hide)" />
        </div>
        <TextArea label="Notes for the sitter" optional rows={4} value={form.notes || ''} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="House keys, routines, where the food is kept…" maxLength={4000} />
        <p className="text-xs text-ink-400">The page includes each pet's photo, feeding notes, allergies, care instructions, emergency contact and vet.</p>
      </form>
    </Modal>
  );
}

function Section({ title, count, children, action }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-lg font-semibold">{title}{count != null && <span className="ml-2 text-sm font-normal text-ink-400">{count}</span>}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function Sharing() {
  const toast = useToast();
  const { plan, billing } = usePlan();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'family';
  const { data, error, loading, reload } = useApi('/sharing');
  const sitter = useApi('/sitter-shares');
  const pets = useApi('/pets');
  const owned = (pets.data?.pets ?? []).filter((p) => p.role === 'owner');
  const [invite, setInvite] = useState(false);
  const [sitterOpen, setSitterOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const isPlus = plan === 'plus';

  useEffect(() => {
    if (params.get('invite') === '1' && isPlus && owned.length) { setInvite(true); const p = new URLSearchParams(params); p.delete('invite'); setParams(p, { replace: true }); }
  }, [params, isPlus, owned.length]); // eslint-disable-line

  const act = async (fn, msg, after = reload) => { try { await fn(); toast.success(msg); after(); pets.reload(); } catch (e) { toast.error(e.message); throw e; } };

  // Group access I've granted by person.
  const people = {};
  for (const g of data?.grantedByMe ?? []) (people[g.userEmail] ||= { name: g.userName, email: g.userEmail, items: [] }).items.push(g);

  return (
    <div className="animate-fade-up">
      <PageHeader title="Sharing" description="Bring family and pet sitters into your pets' care — on your terms."
        actions={tab === 'family'
          ? isPlus && <Button icon={UserPlus} onClick={() => setInvite(true)} disabled={!owned.length}>Invite</Button>
          : isPlus && <Button icon={Link2} onClick={() => setSitterOpen(true)} disabled={!owned.length}>New sitter link</Button>} />

      <div className="mb-6">
        <Segmented value={tab} onChange={(v) => setParams(v === 'family' ? {} : { tab: v }, { replace: true })} label="Sharing type"
          options={[{ value: 'family', label: <span className="inline-flex items-center gap-1.5"><Users className="size-4" />Family</span> }, { value: 'sitters', label: <span className="inline-flex items-center gap-1.5"><HeartHandshake className="size-4" />Pet sitters</span> }]} />
      </div>

      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <div className="space-y-4">{[0, 1].map((i) => <Skeleton key={i} className="h-32" />)}</div> : tab === 'family' ? (
        <div className="space-y-5">
          {data.incoming.length > 0 && (
            <Section title="Invitations for you" count={data.incoming.length}>
              <ul className="divide-y divide-cream-200">
                {data.incoming.map((i) => (
                  <li key={i.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1">
                      <p className="font-medium">{i.senderName} invited you to care for <strong>{i.petName}</strong></p>
                      <p className="text-sm text-ink-500">{PERMS[i.permission].label} access · {SPECIES[i.species]} · {relative(i.createdAt)}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" icon={X} onClick={() => act(() => api.post(`/sharing/invitations/${i.id}/decline`), 'Invitation declined').catch(() => {})}>Decline</Button>
                      <Button size="sm" icon={Check} onClick={() => act(() => api.post(`/sharing/invitations/${i.id}/accept`), `You now have access to ${i.petName}`).catch(() => {})}>Accept</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {billing && !isPlus && <UpgradeNotice title="Share care with your family">Inviting others to your pets is part of PetPocket Plus. Invitations you receive work on any plan.</UpgradeNotice>}

          <Section title="People with access to your pets" count={Object.keys(people).length || null}>
            {Object.keys(people).length === 0 ? (
              <EmptyState compact icon={Users} title="Only you, for now" action={isPlus && owned.length > 0 && <Button variant="soft" size="sm" icon={UserPlus} onClick={() => setInvite(true)}>Invite someone</Button>}>
                Invite a partner, family member or regular helper as a viewer or editor.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-cream-200">
                {Object.values(people).map((p) => (
                  <li key={p.email} className="py-4">
                    <div className="flex items-center gap-3">
                      <span className="grid place-items-center size-9 rounded-full bg-lav-100 text-lav-600 font-semibold text-sm">{p.name[0]?.toUpperCase()}</span>
                      <div className="min-w-0"><p className="font-medium truncate">{p.name}</p><p className="text-sm text-ink-500 truncate">{p.email}</p></div>
                    </div>
                    <ul className="mt-3 sm:ml-12 space-y-2">
                      {p.items.map((g) => (
                        <li key={g.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-cream-100 px-3 py-2">
                          <span className="flex-1 min-w-24 text-[15px] font-medium">{g.petName}</span>
                          <select className="input h-9 py-1 w-auto text-sm" value={g.permission} aria-label={`Permission for ${p.email} on ${g.petName}`}
                            onChange={(e) => act(() => api.patch(`/sharing/access/${g.id}`, { permission: e.target.value }), 'Permission updated').catch(() => {})}>
                            <option value="viewer">Viewer</option><option value="editor">Editor</option>
                          </select>
                          <Button size="sm" variant="danger-ghost" onClick={() => setConfirm({ title: 'Remove access?', body: `${p.email} will no longer be able to see ${g.petName}.`, label: 'Remove access', run: () => act(() => api.del(`/sharing/access/${g.id}`), 'Access removed') })}>Remove</Button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {data.sent.length > 0 && (
            <Section title="Pending invitations" count={data.sent.length}>
              <ul className="divide-y divide-cream-200">
                {data.sent.map((i) => (
                  <li key={i.id} className="py-3 flex items-center gap-3">
                    <Clock className="size-4 text-ink-400 shrink-0" />
                    <div className="flex-1 min-w-0"><p className="font-medium truncate">{i.recipientEmail}</p><p className="text-sm text-ink-500">{i.petName} · {PERMS[i.permission].label} · sent {relative(i.createdAt)}</p></div>
                    <Button size="sm" variant="ghost" onClick={() => act(() => api.del(`/sharing/invitations/${i.id}`), 'Invitation canceled').catch(() => {})}>Cancel</Button>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="Shared with you" count={data.sharedWithMe.length || null}>
            {data.sharedWithMe.length === 0 ? (
              <EmptyState compact icon={Inbox} title="Nothing shared with you yet">When someone invites you to help care for their pet, it will appear here.</EmptyState>
            ) : (
              <ul className="divide-y divide-cream-200">
                {data.sharedWithMe.map((s) => (
                  <li key={s.id} className="py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0"><p className="font-medium">{s.petName}</p><p className="text-sm text-ink-500">Owned by {s.ownerName}</p></div>
                    <Badge tone="lav">{PERMS[s.permission].label}</Badge>
                    <Button size="sm" variant="ghost" onClick={() => setConfirm({ title: `Leave ${s.petName}'s care team?`, body: 'You will lose access until you are invited again.', label: 'Leave', run: () => act(() => api.del(`/sharing/access/${s.id}`), `You left ${s.petName}'s care team`) })}>Leave</Button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      ) : (
        <div className="space-y-5">
          {billing && !isPlus && <UpgradeNotice title="Make pet sitting easier">Pet-sitter pages with expiring, revocable links are part of PetPocket Plus.</UpgradeNotice>}
          <Section title="Sitter links" count={sitter.data?.shares.length || null}>
            {sitter.loading ? <Skeleton className="h-16" /> : !sitter.data?.shares.length ? (
              <EmptyState compact icon={Link2} title="No sitter links yet" action={isPlus && owned.length > 0 && <Button variant="soft" size="sm" icon={Link2} onClick={() => setSitterOpen(true)}>Create a sitter link</Button>}>
                Share a read-only care summary with a sitter — feeding, care notes, emergency contacts and upcoming appointments.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-cream-200">
                {sitter.data.shares.map((s) => (
                  <li key={s.id} className="py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2"><p className="font-medium truncate">{s.label}</p>
                        <Badge tone={s.status === 'active' ? 'sage' : s.status === 'revoked' ? 'clay' : 'neutral'}>{s.status === 'active' ? 'Active' : s.status === 'revoked' ? 'Revoked' : 'Expired'}</Badge></div>
                      <p className="text-sm text-ink-500">
                        {s.petIds.map((id) => owned.find((p) => p.id === id)?.name).filter(Boolean).join(', ') || 'Pets removed'} · {s.status === 'active' ? `expires ${dateShort(s.expiresAt)}` : s.status === 'revoked' ? `revoked ${relative(s.revokedAt)}` : `expired ${dateShort(s.expiresAt)}`} · viewed {s.viewCount}×
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {s.status === 'active' && <Button size="sm" variant="secondary" icon={Ban} onClick={() => setConfirm({ title: 'Revoke this link?', body: 'The sitter will immediately lose access to this page.', label: 'Revoke link', run: () => act(() => api.post(`/sitter-shares/${s.id}/revoke`), 'Link revoked', sitter.reload) })}>Revoke</Button>}
                      <button className="p-2 rounded-lg text-ink-400 hover:text-clay-600 hover:bg-clay-50" aria-label={`Delete ${s.label}`} onClick={() => setConfirm({ title: 'Delete this link?', body: 'It will be revoked and removed from your list.', label: 'Delete', run: () => act(() => api.del(`/sitter-shares/${s.id}`), 'Link deleted', sitter.reload) })}><Trash2 className="size-4" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <p className="text-xs text-ink-400 px-1">Links are random and unguessable, read-only, and never include documents or your account details. For security, a link is only shown once when created.</p>
        </div>
      )}

      <InviteModal open={invite} onClose={() => setInvite(false)} pets={owned} onSent={reload} />
      <SitterModal open={sitterOpen} onClose={() => setSitterOpen(false)} pets={owned} onCreated={sitter.reload} />
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.title} description={confirm?.body} confirmLabel={confirm?.label} onConfirm={() => confirm.run()} />
    </div>
  );
}
