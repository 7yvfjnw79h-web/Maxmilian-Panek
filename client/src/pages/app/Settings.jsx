import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ChevronRight, CreditCard, Users, ShieldCheck } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePlan } from '../../context/PlanContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Button, TextField, Toggle, Modal, Badge, SelectField } from '../../components/ui';
import { PageHeader } from '../../components/PageHeader.jsx';
import { Link } from 'react-router-dom';
import { dateLong } from '../../lib/format.js';

function Card({ title, description, children, id }) {
  return (
    <section id={id} className="card p-5 sm:p-7 grid gap-6 lg:grid-cols-[15rem_1fr] scroll-mt-20">
      <div><h2 className="text-lg font-semibold">{title}</h2>{description && <p className="text-sm text-ink-500 mt-1 leading-relaxed">{description}</p>}</div>
      <div>{children}</div>
    </section>
  );
}

function ProfileForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, email: user.email, currentPassword: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const emailChanged = form.email.trim().toLowerCase() !== user.email.toLowerCase();
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errs.email = 'Enter a valid email address';
    if (emailChanged && !form.currentPassword) errs.currentPassword = 'Required to change your email';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { user: u } = await api.patch('/auth/me', { name: form.name.trim(), email: form.email.trim(), currentPassword: form.currentPassword || undefined });
      setUser(u); setForm({ name: u.name, email: u.email, currentPassword: '' });
      toast.success('Profile saved');
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <TextField label="Name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} maxLength={80} />
      <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
      {emailChanged && <TextField className="sm:col-span-2" label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} error={errors.currentPassword} hint="Needed to confirm an email change." />}
      <div className="sm:col-span-2 flex justify-end"><Button type="submit" loading={busy}>Save profile</Button></div>
    </form>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.currentPassword) errs.currentPassword = 'Enter your current password';
    if (form.newPassword.length < 8) errs.newPassword = 'Use at least 8 characters';
    if (form.newPassword !== form.confirm) errs.confirm = "Passwords don't match";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api.post('/auth/me/password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password updated. Other devices were signed out.');
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <TextField className="sm:col-span-2" label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} error={errors.currentPassword} />
      <TextField label="New password" type="password" autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} error={errors.newPassword} />
      <TextField label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={errors.confirm} />
      <div className="sm:col-span-2 flex justify-end"><Button type="submit" variant="secondary" loading={busy}>Update password</Button></div>
    </form>
  );
}

const ZONES = (() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return []; } })();

function TimeZoneSetting() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const detected = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
  const current = user.timezone || '';
  const options = [...new Set([current, detected, ...ZONES].filter(Boolean))].sort();
  const save = async (tz) => {
    if (!tz || tz === current) return;
    try { const { user: u } = await api.patch('/auth/me/preferences', { timezone: tz }); setUser(u); toast.success('Time zone saved'); }
    catch (e) { toast.error(e.message); }
  };
  return (
    <div className="py-4">
      <SelectField label="Time zone" value={current} onChange={(e) => save(e.target.value)}
        hint={current && detected && current !== detected ? `This device is set to ${detected.replace(/_/g, ' ')}.` : 'Used for the times shown in reminder emails.'}>
        {!current && <option value="">Not set (UTC)</option>}
        {options.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
      </SelectField>
    </div>
  );
}

export default function Settings() {
  const { user, setUser } = useAuth();
  const { plan, billing } = usePlan();
  const toast = useToast();
  const nav = useNavigate();
  const [del, setDel] = useState(false);
  const [delPw, setDelPw] = useState('');
  const [delErr, setDelErr] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const pref = async (key, value) => {
    const prev = user;
    setUser({ ...user, preferences: { ...user.preferences, [key]: value } });
    try { const { user: u } = await api.patch('/auth/me/preferences', { [key]: value }); setUser(u); toast.success('Preference saved'); }
    catch (e) { setUser(prev); toast.error(e.message); }
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await api.get('/auth/me/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `petpocket-export-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      toast.success('Your data export has been downloaded');
    } catch (e) { toast.error(e.message); } finally { setExporting(false); }
  };

  const deleteAccount = async () => {
    if (!delPw) return setDelErr('Enter your password to confirm');
    setDeleting(true); setDelErr('');
    try { await api.del('/auth/me', { password: delPw }); setUser(null); nav('/', { replace: true }); }
    catch (e) { setDelErr(e.message); setDeleting(false); }
  };

  return (
    <div className="animate-fade-up space-y-5 pb-10">
      <PageHeader title="Settings" description={`Member since ${dateLong(user.createdAt)}`} />

      <Card title="Personal information" description="Your name appears to people you share pets with."><ProfileForm /></Card>
      <Card title="Password" description="Changing your password signs you out on other devices."><PasswordForm /></Card>

      <Card title="Notifications" description="How PetPocket lets you know about reminders.">
        <div className="divide-y divide-cream-200 -my-3">
          <Toggle label="In-app notifications" description="Show due and overdue reminders in the bell menu." checked={user.preferences.notifyInApp} onChange={(v) => pref('notifyInApp', v)} />
          <Toggle label="Email reminders" description="Send an email about an hour before reminders set to “Email”." checked={user.preferences.notifyEmail} onChange={(v) => pref('notifyEmail', v)} />
          <TimeZoneSetting />
        </div>
      </Card>

      <Card title="Privacy" description="Control what others see, and take your data with you.">
        <div className="divide-y divide-cream-200 -mt-3">
          <Toggle label="Share activity with family" description="People with access to a pet can see recent activity for that pet on their dashboard." checked={user.preferences.activityVisibleToShared} onChange={(v) => pref('activityVisibleToShared', v)} />
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div><p className="text-[15px] font-medium">Export your data</p><p className="text-sm text-ink-500">Download your account, pets, reminders, sharing and billing history as JSON.</p></div>
            <Button variant="secondary" icon={Download} onClick={exportData} loading={exporting}>Export</Button>
          </div>
          <p className="pt-4 text-sm text-ink-500 flex items-start gap-2"><ShieldCheck className="size-4 text-sage-600 shrink-0 mt-0.5" />Documents and photos are stored privately and can only be opened by signed-in people you've given access to. <Link to="/privacy" className="link">Privacy Policy</Link></p>
        </div>
      </Card>

      <Card title="Subscription & sharing">
        <div className="grid gap-3">
          <Link to="/app/billing" className="flex items-center gap-4 rounded-2xl border border-cream-300 px-4 py-3.5 hover:bg-cream-50 transition">
            <CreditCard className="size-5 text-ink-500" />
            <div className="flex-1"><p className="font-medium">Plan & billing</p><p className="text-sm text-ink-500">{plan === 'plus' ? 'PetPocket Plus' : 'Free plan'}{billing?.mode === 'demo' && ' · demo mode'}</p></div>
            {plan === 'plus' ? <Badge tone="sage">Plus</Badge> : <Badge>Free</Badge>}
            <ChevronRight className="size-4 text-ink-400" />
          </Link>
          <Link to="/app/sharing" className="flex items-center gap-4 rounded-2xl border border-cream-300 px-4 py-3.5 hover:bg-cream-50 transition">
            <Users className="size-5 text-ink-500" />
            <div className="flex-1"><p className="font-medium">Shared access</p><p className="text-sm text-ink-500">Manage family members and pet-sitter links</p></div>
            <ChevronRight className="size-4 text-ink-400" />
          </Link>
        </div>
      </Card>

      <Card title="Delete account" description="Permanently remove your account and all of its data.">
        <div className="rounded-2xl border border-clay-100 bg-clay-50/50 p-5">
          <p className="text-[15px] text-ink-700">This deletes your pets, reminders, documents, photos, sharing and sitter links. People you shared with lose access. Any active subscription is canceled. This can't be undone.</p>
          <Button variant="danger" className="mt-4" onClick={() => { setDel(true); setDelPw(''); setDelErr(''); }}>Delete my account</Button>
        </div>
      </Card>

      <Modal open={del} onClose={() => !deleting && setDel(false)} size="sm" title="Delete your account?"
        footer={<><Button variant="secondary" onClick={() => setDel(false)} disabled={deleting}>Cancel</Button><Button variant="danger" onClick={deleteAccount} loading={deleting}>Delete everything</Button></>}>
        <p className="text-[15px] text-ink-500 mb-4">Enter your password to confirm. All of your data will be permanently deleted.</p>
        <TextField label="Password" type="password" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} error={delErr} onKeyDown={(e) => e.key === 'Enter' && deleteAccount()} />
      </Modal>
    </div>
  );
}
