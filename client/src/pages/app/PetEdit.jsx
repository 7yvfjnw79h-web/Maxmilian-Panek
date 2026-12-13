import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';
import { api } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { usePlan } from '../../context/PlanContext.jsx';
import { Button, TextField, TextArea, SelectField, Segmented, PageLoader, ErrorState } from '../../components/ui';
import { PhotoPicker, validatePhoto } from '../../components/PhotoPicker.jsx';
import { UpgradeNotice } from '../../components/UpgradeNotice.jsx';

const EMPTY = {
  name: '', species: 'dog', breed: '', birthDate: '', birthDateApproximate: false, gender: '', weightKg: '', description: '',
  dietaryNotes: '', allergies: '', careInstructions: '', emergencyContactName: '', emergencyContactPhone: '',
  vetName: '', vetClinic: '', vetPhone: '', vetAddress: '',
};

function Section({ title, description, children }) {
  return (
    <section className="card p-5 sm:p-7 grid gap-6 lg:grid-cols-[14rem_1fr]">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="text-sm text-ink-500 mt-1 leading-relaxed">{description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export default function PetEdit() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const toast = useToast();
  const { reload: reloadPlan } = usePlan();
  const [form, setForm] = useState(EMPTY);
  const [photo, setPhoto] = useState({ file: null, preview: null, removed: false });
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [upgrade, setUpgrade] = useState('');

  useEffect(() => {
    if (!editing) return;
    api.get(`/pets/${id}`).then(({ pet }) => {
      if (pet.role === 'viewer') { nav(`/app/pets/${id}`, { replace: true }); return; }
      const f = { ...EMPTY };
      for (const k of Object.keys(EMPTY)) f[k] = pet[k] ?? EMPTY[k];
      setForm(f);
      setPhoto({ file: null, preview: pet.photoUrl, removed: false });
    }).catch(setLoadError).finally(() => setLoading(false));
  }, [id, editing, nav]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (form.birthDate && form.birthDate > format(new Date(), 'yyyy-MM-dd')) errs.birthDate = "Birthday can't be in the future";
    if (form.weightKg !== '' && form.weightKg !== null && !(Number(form.weightKg) > 0 && Number(form.weightKg) < 1000)) errs.weightKg = 'Enter a weight between 0 and 999 kg';
    setErrors(errs);
    if (Object.keys(errs).length) { toast.error('Please check the highlighted fields.'); return; }
    setBusy(true); setUpgrade('');
    const payload = { ...form, gender: form.gender || null, weightKg: form.weightKg === '' ? null : form.weightKg };
    try {
      const { pet } = editing ? await api.patch(`/pets/${id}`, payload) : await api.post('/pets', payload);
      if (photo.file) {
        const fd = new FormData(); fd.append('photo', photo.file);
        await api.post(`/pets/${pet.id}/photo`, fd).catch((err) => toast.error(`Profile saved, but the photo failed: ${err.message}`));
      } else if (editing && photo.removed) {
        await api.del(`/pets/${pet.id}/photo`).catch(() => {});
      }
      toast.success(editing ? 'Profile updated' : `${pet.name} was added`);
      reloadPlan();
      nav(`/app/pets/${pet.id}`);
    } catch (err) {
      if (err.status === 402) { setUpgrade(err.message); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else { setErrors(err.fields || {}); toast.error(err.message); }
    } finally { setBusy(false); }
  };

  if (loading) return <PageLoader />;
  if (loadError) return <div className="pt-6"><ErrorState error={loadError} /></div>;

  return (
    <form onSubmit={submit} className="animate-fade-up space-y-5 pb-10" noValidate>
      <div className="pt-4">
        <Link to={editing ? `/app/pets/${id}` : '/app/pets'} className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900"><ArrowLeft className="size-4" />{editing ? 'Back to profile' : 'Pets'}</Link>
        <h1 className="mt-3 text-3xl font-semibold">{editing ? `Edit ${form.name || 'profile'}` : 'Add a pet'}</h1>
      </div>
      {upgrade && <UpgradeNotice title="Add more pets with Plus">{upgrade}</UpgradeNotice>}

      <Section title="Basic information" description="The essentials that appear on cards and sitter pages.">
        <div className="sm:col-span-2 flex justify-center sm:justify-start">
          <PhotoPicker preview={photo.preview} size="size-28"
            onPick={(f) => { const er = validatePhoto(f); if (er) return toast.error(er); setPhoto({ file: f, preview: URL.createObjectURL(f), removed: false }); }}
            onClear={() => setPhoto({ file: null, preview: null, removed: true })} />
        </div>
        <TextField label="Name" value={form.name} onChange={set('name')} error={errors.name} maxLength={60} />
        <div>
          <span className="label">Type</span>
          <Segmented value={form.species} onChange={(v) => setForm({ ...form, species: v })} label="Pet type" options={[{ value: 'dog', label: 'Dog' }, { value: 'cat', label: 'Cat' }, { value: 'other', label: 'Other' }]} />
        </div>
        <TextField label="Breed" optional value={form.breed || ''} onChange={set('breed')} maxLength={80} placeholder="e.g. Labrador" />
        <SelectField label="Gender" optional value={form.gender || ''} onChange={set('gender')}>
          <option value="">Not specified</option><option value="female">Female</option><option value="male">Male</option><option value="unknown">Unknown</option>
        </SelectField>
        <div>
          <TextField label="Date of birth" optional type="date" max={format(new Date(), 'yyyy-MM-dd')} value={form.birthDate || ''} onChange={set('birthDate')} error={errors.birthDate} />
          <label className="mt-2 flex items-center gap-2 text-sm text-ink-500"><input type="checkbox" className="size-4 accent-sage-600" checked={!!form.birthDateApproximate} onChange={set('birthDateApproximate')} />This date is approximate</label>
        </div>
        <TextField label="Weight (kg)" optional type="number" step="0.1" min="0" inputMode="decimal" value={form.weightKg ?? ''} onChange={set('weightKg')} error={errors.weightKg} />
        <TextArea className="sm:col-span-2" label="About" optional value={form.description || ''} onChange={set('description')} maxLength={2000} placeholder="Personality, habits, favourite toys…" />
      </Section>

      <Section title="Care information" description="Shown to family members and on pet-sitter pages you create.">
        <TextArea className="sm:col-span-2" label="Dietary notes" optional value={form.dietaryNotes || ''} onChange={set('dietaryNotes')} maxLength={2000} placeholder="Food brand, portions, feeding times" />
        <TextArea className="sm:col-span-2" label="Allergies" optional rows={2} value={form.allergies || ''} onChange={set('allergies')} maxLength={1000} />
        <TextArea className="sm:col-span-2" label="Important care instructions" optional rows={4} value={form.careInstructions || ''} onChange={set('careInstructions')} maxLength={4000} placeholder="Medication, walks, behaviour notes, things to avoid" />
      </Section>

      <Section title="Contacts" description="Who to call if something goes wrong.">
        <TextField label="Emergency contact name" optional value={form.emergencyContactName || ''} onChange={set('emergencyContactName')} maxLength={100} />
        <TextField label="Emergency contact phone" optional type="tel" value={form.emergencyContactPhone || ''} onChange={set('emergencyContactPhone')} maxLength={40} />
        <TextField label="Veterinarian" optional value={form.vetName || ''} onChange={set('vetName')} maxLength={100} placeholder="Dr. Name" />
        <TextField label="Clinic" optional value={form.vetClinic || ''} onChange={set('vetClinic')} maxLength={120} />
        <TextField label="Vet phone" optional type="tel" value={form.vetPhone || ''} onChange={set('vetPhone')} maxLength={40} />
        <TextField label="Clinic address" optional value={form.vetAddress || ''} onChange={set('vetAddress')} maxLength={200} />
      </Section>

      <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sticky bottom-20 lg:bottom-4 z-10">
        <Button variant="secondary" to={editing ? `/app/pets/${id}` : '/app/pets'}>Cancel</Button>
        <Button type="submit" loading={busy} className="shadow-[var(--shadow-lift)]">{editing ? 'Save changes' : 'Add pet'}</Button>
      </div>
    </form>
  );
}
