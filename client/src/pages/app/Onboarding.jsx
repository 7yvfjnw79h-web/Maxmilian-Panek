import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dog, Cat, Rabbit, ArrowLeft, ArrowRight, PartyPopper, Plus } from 'lucide-react';
import { subMonths, format } from 'date-fns';
import { Logo } from '../../components/Logo.jsx';
import { Button, TextField, Segmented, PetAvatar } from '../../components/ui';
import { PhotoPicker, validatePhoto } from '../../components/PhotoPicker.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../lib/api.js';

const SPECIES = [
  { value: 'dog', label: 'Dog', icon: Dog, tone: 'bg-sage-50 text-sage-700' },
  { value: 'cat', label: 'Cat', icon: Cat, tone: 'bg-lav-50 text-lav-600' },
  { value: 'other', label: 'Other', icon: Rabbit, tone: 'bg-honey-50 text-honey-600' },
];
const blank = { species: '', name: '', photo: null, preview: null, mode: 'birthday', birthDate: '', years: '', months: '' };

export default function Onboarding() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [pet, setPet] = useState(blank);
  const [created, setCreated] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [limitHit, setLimitHit] = useState(false);

  useEffect(() => () => pet.preview && URL.revokeObjectURL(pet.preview), [pet.preview]);
  const total = 5; // species, name, photo, birthday, another
  const go = (n) => { setErr(''); setStep(n); };

  const birthPayload = () => {
    if (pet.mode === 'birthday') return pet.birthDate ? { birthDate: pet.birthDate, birthDateApproximate: false } : {};
    const y = Number(pet.years || 0), m = Number(pet.months || 0);
    if (!y && !m) return {};
    return { birthDate: format(subMonths(new Date(), y * 12 + m), 'yyyy-MM-dd'), birthDateApproximate: true };
  };

  const savePet = async (skipBirth = false) => {
    if (!skipBirth && pet.mode === 'birthday' && pet.birthDate && new Date(pet.birthDate) > new Date()) return setErr("The birthday can't be in the future.");
    if (!skipBirth && pet.mode === 'age' && (Number(pet.years) < 0 || Number(pet.years) > 40 || Number(pet.months) < 0 || Number(pet.months) > 11)) return setErr('Enter 0–40 years and 0–11 months.');
    setBusy(true); setErr('');
    try {
      const { pet: p } = await api.post('/pets', { name: pet.name.trim(), species: pet.species, ...(skipBirth ? {} : birthPayload()) });
      let saved = p;
      if (pet.photo) {
        const fd = new FormData(); fd.append('photo', pet.photo);
        try { saved = (await api.post(`/pets/${p.id}/photo`, fd)).pet; } catch (e) { toast.error(`Saved ${p.name}, but the photo didn't upload: ${e.message}`); }
      }
      setCreated((c) => [...c, saved]);
      go(5);
    } catch (e) {
      if (e.status === 402) { setLimitHit(true); go(5); } else setErr(e.message);
    } finally { setBusy(false); }
  };

  const finish = async () => {
    setBusy(true);
    try {
      const { user: u } = await api.post('/auth/me/onboarded');
      setUser(u);
      const intent = sessionStorage.getItem('pp_intent');
      sessionStorage.removeItem('pp_intent');
      nav(intent === 'plus' ? '/app/billing' : '/app', { replace: true });
    } catch (e) { toast.error(e.message); setBusy(false); }
  };

  const Progress = () => step > 0 && step <= 5 ? (
    <div className="flex gap-1.5 mb-10" aria-label={`Step ${step} of ${total}`}>
      {Array.from({ length: total }).map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i < step ? 'bg-sage-500' : 'bg-cream-300'}`} />)}
    </div>
  ) : null;

  const Nav = ({ onNext, nextLabel = 'Continue', canNext = true, skip }) => (
    <div className="mt-10 flex items-center justify-between gap-3">
      <Button variant="ghost" onClick={() => go(step - 1)} icon={ArrowLeft}>Back</Button>
      <div className="flex gap-2">
        {skip && <Button variant="secondary" onClick={skip}>Skip</Button>}
        <Button onClick={onNext} disabled={!canNext} loading={busy}>{nextLabel}{!busy && <ArrowRight className="size-4" />}</Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex flex-col bg-[radial-gradient(50%_40%_at_50%_0%,var(--color-sage-50),transparent)]">
      <div className="px-5 sm:px-10 py-6 flex justify-between items-center">
        <Logo to="#" />
        {step > 0 && step < 6 && <button onClick={finish} className="text-sm text-ink-400 hover:text-ink-700">Skip setup</button>}
      </div>
      <div className="flex-1 flex items-start sm:items-center justify-center px-5 pb-16">
        <div className="w-full max-w-lg" key={step}>
          <Progress />
          <div className="animate-fade-up">
            {step === 0 && (
              <div className="text-center">
                <div className="mx-auto mb-6 flex justify-center -space-x-3">
                  {SPECIES.map((s) => <span key={s.value} className={`grid place-items-center size-16 rounded-3xl ring-4 ring-cream-100 ${s.tone}`}><s.icon className="size-7" strokeWidth={1.5} /></span>)}
                </div>
                <h1 className="text-4xl font-semibold">Welcome, {user.firstName}!</h1>
                <p className="mt-3 text-lg text-ink-500 max-w-md mx-auto">Let's set up your first pet. It takes about a minute, and you can skip anything that's optional.</p>
                <Button size="lg" className="mt-9" onClick={() => go(1)}>Let's go <ArrowRight className="size-4" /></Button>
              </div>
            )}

            {step === 1 && (
              <>
                <h1 className="text-3xl font-semibold">{created.length ? 'What kind of pet is next?' : 'What kind of pet do you have?'}</h1>
                <div className="mt-8 grid grid-cols-3 gap-3" role="radiogroup" aria-label="Pet type">
                  {SPECIES.map((s) => (
                    <button key={s.value} role="radio" aria-checked={pet.species === s.value} onClick={() => setPet({ ...pet, species: s.value })}
                      className={`card p-5 flex flex-col items-center gap-3 transition ${pet.species === s.value ? 'border-sage-400 ring-4 ring-sage-100' : 'hover:border-cream-400'}`}>
                      <span className={`grid place-items-center size-14 rounded-2xl ${s.tone}`}><s.icon className="size-7" strokeWidth={1.5} /></span>
                      <span className="font-medium">{s.label}</span>
                    </button>
                  ))}
                </div>
                <Nav onNext={() => go(2)} canNext={!!pet.species} />
              </>
            )}

            {step === 2 && (
              <form onSubmit={(e) => { e.preventDefault(); if (pet.name.trim()) go(3); }}>
                <h1 className="text-3xl font-semibold">What's your {pet.species === 'other' ? 'pet' : pet.species}'s name?</h1>
                <TextField className="mt-8" label="Name" value={pet.name} maxLength={60} onChange={(e) => setPet({ ...pet, name: e.target.value })} placeholder={pet.species === 'cat' ? 'e.g. Luna' : 'e.g. Biscuit'} autoFocus />
                <Nav onNext={() => go(3)} canNext={!!pet.name.trim()} />
              </form>
            )}

            {step === 3 && (
              <>
                <h1 className="text-3xl font-semibold">Add a photo of {pet.name}</h1>
                <p className="mt-2 text-ink-500">Optional — it makes the dashboard feel like home.</p>
                <div className="mt-8">
                  <PhotoPicker preview={pet.preview} onPick={(f) => { const e = validatePhoto(f); if (e) return setErr(e); setErr(''); setPet({ ...pet, photo: f, preview: URL.createObjectURL(f) }); }} onClear={() => setPet({ ...pet, photo: null, preview: null })} />
                  {err && <p role="alert" className="mt-3 text-center text-sm text-clay-600">{err}</p>}
                </div>
                <Nav onNext={() => go(4)} skip={!pet.photo ? () => go(4) : undefined} canNext={!!pet.photo} />
              </>
            )}

            {step === 4 && (
              <form onSubmit={(e) => { e.preventDefault(); savePet(); }}>
                <h1 className="text-3xl font-semibold">When was {pet.name} born?</h1>
                <p className="mt-2 text-ink-500">Optional. An approximate age is fine too.</p>
                <div className="mt-8"><Segmented value={pet.mode} onChange={(m) => setPet({ ...pet, mode: m })} options={[{ value: 'birthday', label: 'I know the birthday' }, { value: 'age', label: 'Approximate age' }]} label="Birthday or age" /></div>
                {pet.mode === 'birthday' ? (
                  <TextField className="mt-5" label="Birthday" type="date" max={format(new Date(), 'yyyy-MM-dd')} value={pet.birthDate} onChange={(e) => setPet({ ...pet, birthDate: e.target.value })} />
                ) : (
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <TextField label="Years" type="number" min="0" max="40" inputMode="numeric" value={pet.years} onChange={(e) => setPet({ ...pet, years: e.target.value })} />
                    <TextField label="Months" type="number" min="0" max="11" inputMode="numeric" value={pet.months} onChange={(e) => setPet({ ...pet, months: e.target.value })} />
                  </div>
                )}
                {err && <p role="alert" className="mt-4 text-sm text-clay-600">{err}</p>}
                <Nav onNext={() => savePet()} nextLabel={`Save ${pet.name}`} skip={() => savePet(true)} />
              </form>
            )}

            {step === 5 && (
              <div className="text-center">
                {limitHit ? (
                  <>
                    <h1 className="text-3xl font-semibold">Free plan covers one pet</h1>
                    <p className="mt-3 text-ink-500 max-w-md mx-auto">You can add more pets with PetPocket Plus (€2.99/month) — upgrade any time from your dashboard.</p>
                  </>
                ) : (
                  <>
                    <div className="flex justify-center -space-x-3 mb-6">{created.map((p) => <PetAvatar key={p.id} pet={p} size="lg" className="ring-4 ring-cream-100" />)}</div>
                    <h1 className="text-3xl font-semibold">{created.at(-1)?.name} is all set!</h1>
                    <p className="mt-3 text-ink-500">Would you like to add another pet?</p>
                  </>
                )}
                <div className="mt-9 flex flex-col sm:flex-row gap-3 justify-center">
                  {!limitHit && <Button variant="secondary" size="lg" icon={Plus} onClick={() => { setPet(blank); go(1); }}>Add another pet</Button>}
                  <Button size="lg" onClick={() => go(6)}>{limitHit ? 'Continue' : "No, I'm done"}</Button>
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="text-center">
                <span className="mx-auto grid place-items-center size-16 rounded-3xl bg-sage-100 text-sage-700"><PartyPopper className="size-7" strokeWidth={1.5} /></span>
                <h1 className="mt-6 text-4xl font-semibold">You're ready</h1>
                <p className="mt-3 text-lg text-ink-500 max-w-md mx-auto">Your dashboard is where you'll see upcoming care, recent activity and quick actions.</p>
                <Button size="lg" className="mt-9" onClick={finish} loading={busy}>Go to my dashboard <ArrowRight className="size-4" /></Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
