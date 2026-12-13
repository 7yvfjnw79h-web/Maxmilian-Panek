import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MailCheck, CalendarCheck2, Users, FolderLock, Eye, EyeOff } from 'lucide-react';
import { Logo } from '../../components/Logo.jsx';
import { Button, TextField } from '../../components/ui';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../lib/api.js';

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-2">
      <div className="flex flex-col px-5 sm:px-10 py-8">
        <Logo />
        <div className="flex-1 flex items-center justify-center py-10">
          <div className="w-full max-w-sm animate-fade-up">
            <h1 className="text-3xl font-semibold">{title}</h1>
            {subtitle && <p className="mt-2 text-ink-500">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <p className="mt-8 text-sm text-ink-500 text-center">{footer}</p>}
          </div>
        </div>
      </div>
      <div className="hidden lg:flex relative m-3 rounded-[2rem] bg-sage-600 overflow-hidden p-12 flex-col justify-end text-white">
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_80%_10%,rgb(255_255_255/0.16),transparent),radial-gradient(50%_50%_at_10%_90%,var(--color-lav-400),transparent)] opacity-90" />
        <div className="relative space-y-3 max-w-sm">
          {[
            { icon: CalendarCheck2, t: 'Reminders that repeat themselves' },
            { icon: FolderLock, t: 'Documents kept private and tidy' },
            { icon: Users, t: 'Family and sitters, on the same page' },
          ].map((x) => (
            <div key={x.t} className="flex items-center gap-3 rounded-2xl bg-white/12 backdrop-blur px-4 py-3 border border-white/15">
              <x.icon className="size-5 text-sage-100" strokeWidth={1.7} /><span className="text-[15px]">{x.t}</span>
            </div>
          ))}
          <p className="pt-6 font-display text-3xl leading-tight">Everything your pet needs, organized in one place.</p>
        </div>
      </div>
    </div>
  );
}

function PasswordField({ label = 'Password', error, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <TextField label={label} type={show ? 'text' : 'password'} error={error} {...props} />
      <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-[2.05rem] p-1.5 rounded-lg text-ink-400 hover:text-ink-700" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null);

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address';
    if (!form.password) errs.password = 'Enter your password';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true); setError('');
    try {
      const u = await login(form.email, form.password);
      nav(u.onboarded ? safeNext(params.get('next')) || '/app' : '/onboarding', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to see what's coming up for your pets." footer={<>New to PetPocket? <Link to="/signup" className="link">Create a free account</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {params.get('reset') && !error && <div role="status" className="rounded-xl bg-sage-50 text-sage-700 text-sm px-4 py-3">Your password was updated. Log in with your new password.</div>}
        {error && <div role="alert" className="rounded-xl bg-clay-50 text-clay-600 text-sm px-4 py-3">{error}</div>}
        <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} autoFocus />
        <PasswordField autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} />
        <div className="flex justify-end -mt-1"><Link to="/forgot-password" className="text-sm link">Forgot password?</Link></div>
        <Button type="submit" className="w-full" size="lg" loading={busy}>Log in</Button>
      </form>
    </AuthShell>
  );
}

export function Signup() {
  const { signup } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Tell us your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address';
    if (form.password.length < 8) errs.password = 'Use at least 8 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true); setError('');
    try {
      await signup(form.name.trim(), form.email, form.password);
      if (params.get('plan') === 'plus') sessionStorage.setItem('pp_intent', 'plus');
      nav('/onboarding', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Create your account" subtitle="Free for one pet. No card required." footer={<>Already have an account? <Link to="/login" className="link">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <div role="alert" className="rounded-xl bg-clay-50 text-clay-600 text-sm px-4 py-3">{error}</div>}
        <TextField label="Your name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} autoFocus />
        <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        <PasswordField autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} hint="At least 8 characters" />
        <Button type="submit" className="w-full" size="lg" loading={busy}>Create account</Button>
        <p className="text-xs text-ink-400 text-center leading-relaxed">By creating an account you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>
      </form>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const { appConfig } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address');
    setBusy(true); setError('');
    try { await api.post('/auth/forgot-password', { email }); setSent(true); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  if (sent) {
    return (
      <AuthShell title="Check your inbox">
        <div className="card p-6 text-center">
          <MailCheck className="size-8 mx-auto text-sage-600" strokeWidth={1.6} />
          <p className="mt-3 text-ink-700">If an account exists for <strong>{email}</strong>, we've sent a link to reset your password. It expires in one hour.</p>
          {appConfig?.mailMode === 'dev-outbox' && <p className="mt-4 text-xs text-ink-400">Development: email isn't configured, so messages appear in the <Link to="/dev/outbox" className="underline">dev outbox</Link>.</p>}
        </div>
        <p className="mt-6 text-center text-sm"><Link to="/login" className="link">Back to log in</Link></p>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we'll send you a reset link." footer={<Link to="/login" className="link">Back to log in</Link>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} autoFocus />
        <Button type="submit" size="lg" className="w-full" loading={busy}>Send reset link</Button>
      </form>
    </AuthShell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const token = params.get('token') || '';
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (pw.length < 8) errs.pw = 'Use at least 8 characters';
    if (pw !== pw2) errs.pw2 = "Passwords don't match";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true); setError('');
    try {
      await api.post('/auth/reset-password', { token, password: pw });
      nav('/login?reset=1', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <AuthShell title="Choose a new password" footer={<Link to="/login" className="link">Back to log in</Link>}>
      {!token ? (
        <div role="alert" className="rounded-xl bg-clay-50 text-clay-600 text-sm px-4 py-3">This reset link is missing its token. <Link to="/forgot-password" className="underline">Request a new link</Link>.</div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <div role="alert" className="rounded-xl bg-clay-50 text-clay-600 text-sm px-4 py-3">{error} <Link to="/forgot-password" className="underline">Request a new link</Link></div>}
          <PasswordField label="New password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={errors.pw} autoFocus />
          <PasswordField label="Confirm new password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errors.pw2} />
          <Button type="submit" size="lg" className="w-full" loading={busy}>Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}
