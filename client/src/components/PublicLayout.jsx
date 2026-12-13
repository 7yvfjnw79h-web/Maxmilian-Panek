import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo.jsx';
import { Button } from './ui';
import { useAuth } from '../context/AuthContext.jsx';

export function PublicNav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const links = [
    { href: '/#features', label: 'Features' },
    { href: '/#how', label: 'How it works' },
    { to: '/pricing', label: 'Pricing' },
    { href: '/#faq', label: 'FAQ' },
  ];
  return (
    <header className="sticky top-0 z-40 bg-cream-100/85 backdrop-blur-md border-b border-cream-300/60">
      <div className="mx-auto max-w-6xl px-5 h-16 flex items-center justify-between">
        <Logo />
        <nav className="hidden md:flex items-center gap-8 text-[15px] text-ink-500" aria-label="Main">
          {links.map((l) => l.to
            ? <NavLink key={l.label} to={l.to} className="hover:text-ink-900 transition-colors">{l.label}</NavLink>
            : <a key={l.label} href={l.href} className="hover:text-ink-900 transition-colors">{l.label}</a>)}
        </nav>
        <div className="hidden md:flex items-center gap-2">
          {user ? (
            <Button to="/app" size="sm">Open dashboard</Button>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">Log in</Button>
              <Button to="/signup" size="sm">Get started free</Button>
            </>
          )}
        </div>
        <button className="md:hidden p-2 -mr-2 rounded-xl hover:bg-cream-200" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t border-cream-300/60 px-5 py-4 flex flex-col gap-1 animate-fade-in bg-cream-100">
          {links.map((l) => l.to
            ? <Link key={l.label} to={l.to} onClick={() => setOpen(false)} className="py-2.5 text-ink-700">{l.label}</Link>
            : <a key={l.label} href={l.href} onClick={() => setOpen(false)} className="py-2.5 text-ink-700">{l.label}</a>)}
          <div className="flex gap-2 pt-3">
            {user ? <Button to="/app" className="flex-1">Open dashboard</Button> : (
              <>
                <Button to="/login" variant="secondary" className="flex-1">Log in</Button>
                <Button to="/signup" className="flex-1">Get started</Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-cream-300/70 bg-cream-50">
      <div className="mx-auto max-w-6xl px-5 py-12 grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 text-sm text-ink-500 max-w-xs leading-relaxed">Everything your pet needs, organized in one place.</p>
        </div>
        <div>
          <p className="text-sm font-semibold mb-3">Product</p>
          <ul className="space-y-2 text-sm text-ink-500">
            <li><a href="/#features" className="hover:text-ink-900">Features</a></li>
            <li><Link to="/pricing" className="hover:text-ink-900">Pricing</Link></li>
            <li><Link to="/signup" className="hover:text-ink-900">Create account</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold mb-3">Company</p>
          <ul className="space-y-2 text-sm text-ink-500">
            <li><Link to="/about" className="hover:text-ink-900">About</Link></li>
            <li><Link to="/contact" className="hover:text-ink-900">Contact</Link></li>
            <li><Link to="/privacy" className="hover:text-ink-900">Privacy Policy</Link></li>
            <li><Link to="/terms" className="hover:text-ink-900">Terms of Service</Link></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-5 pb-8 text-xs text-ink-400">© {new Date().getFullYear()} PetPocket. Made with care for pets and the people who love them.</div>
    </footer>
  );
}

export default function PublicLayout() {
  return (
    <div className="min-h-dvh flex flex-col">
      <PublicNav />
      <main className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}
