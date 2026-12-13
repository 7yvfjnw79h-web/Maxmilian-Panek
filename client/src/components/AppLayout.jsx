import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import { LayoutGrid, PawPrint, CalendarClock, FileText, Users, Settings, LogOut, CreditCard, Sparkles, MoreHorizontal, X } from 'lucide-react';
import { Logo, LogoMark } from './Logo.jsx';
import { NotificationsBell } from './NotificationsBell.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { PlanProvider, usePlan } from '../context/PlanContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const NAV = [
  { to: '/app', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/app/pets', label: 'Pets', icon: PawPrint },
  { to: '/app/reminders', label: 'Reminders', icon: CalendarClock },
  { to: '/app/documents', label: 'Documents', icon: FileText },
  { to: '/app/sharing', label: 'Sharing', icon: Users },
];
const SECONDARY = [
  { to: '/app/billing', label: 'Plan & billing', icon: CreditCard },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

function SideLink({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) => `group flex items-center gap-3 h-10 px-3 rounded-xl text-[15px] transition-colors ${isActive ? 'bg-white text-ink-900 font-medium shadow-[var(--shadow-soft)]' : 'text-ink-500 hover:text-ink-900 hover:bg-cream-200/70'}`}
    >
      {({ isActive }) => (<><Icon className={`size-[18px] ${isActive ? 'text-sage-600' : ''}`} strokeWidth={1.8} />{item.label}</>)}
    </NavLink>
  );
}

function Shell() {
  const { user, logout, appConfig } = useAuth();
  const { plan } = usePlan();
  const nav = useNavigate();
  const toast = useToast();
  const loc = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);

  const doLogout = async () => {
    try { await logout(); nav('/'); } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="min-h-dvh">
      {appConfig?.demoMode && (
        <div className="bg-lav-100 text-lav-600 text-center text-xs font-medium py-1.5 px-4">Demo environment — sample data only. Don't store real information here.</div>
      )}
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-cream-300/70 bg-cream-100 px-4 py-5" style={appConfig?.demoMode ? { top: 28 } : undefined}>
        <Logo to="/app" className="px-2" />
        <nav className="mt-8 flex flex-col gap-1" aria-label="App">
          {NAV.map((i) => <SideLink key={i.to} item={i} />)}
          <div className="my-3 h-px bg-cream-300/70" />
          {SECONDARY.map((i) => <SideLink key={i.to} item={i} />)}
        </nav>
        <div className="mt-auto">
          {plan === 'free' && (
            <Link to="/pricing" className="block rounded-2xl bg-gradient-to-br from-lav-50 to-sage-50 border border-cream-300/70 p-4 mb-4 hover:shadow-[var(--shadow-soft)] transition">
              <p className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="size-4 text-lav-600" />PetPocket Plus</p>
              <p className="text-xs text-ink-500 mt-1 leading-relaxed">Multiple pets, documents, family sharing and more for €2.99/month.</p>
            </Link>
          )}
          <div className="flex items-center gap-3 px-2">
            <div className="grid place-items-center size-9 rounded-full bg-sage-100 text-sage-700 text-sm font-semibold">{user.name[0]?.toUpperCase()}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{user.name}</p>
              <p className="text-xs text-ink-400">{plan === 'plus' ? 'Plus plan' : 'Free plan'}</p>
            </div>
            <button onClick={doLogout} className="p-2 rounded-lg text-ink-400 hover:text-ink-900 hover:bg-cream-200" aria-label="Log out" title="Log out"><LogOut className="size-4" /></button>
          </div>
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-30 lg:ml-64 bg-cream-100/85 backdrop-blur-md border-b border-cream-300/50 lg:border-transparent">
        <div className="h-16 px-4 sm:px-6 lg:px-10 flex items-center justify-between">
          <Link to="/app" className="lg:hidden flex items-center gap-2 font-display text-lg font-semibold" aria-label="PetPocket dashboard"><LogoMark className="size-7" />PetPocket</Link>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-1">
            <NotificationsBell />
            <Link to="/app/settings" className="lg:hidden grid place-items-center size-9 ml-1 rounded-full bg-sage-100 text-sage-700 text-sm font-semibold" aria-label="Account settings">{user.name[0]?.toUpperCase()}</Link>
          </div>
        </div>
      </header>

      <main className="lg:ml-64 px-4 sm:px-6 lg:px-10 pb-28 lg:pb-16 pt-2">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-cream-300/70 pb-[env(safe-area-inset-bottom)]" aria-label="App">
        <div className="grid grid-cols-5">
          {[NAV[0], NAV[1], NAV[2], NAV[3]].map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] ${isActive ? 'text-sage-700 font-medium' : 'text-ink-400'}`}>
              <i.icon className="size-5" strokeWidth={1.8} />{i.label}
            </NavLink>
          ))}
          <button onClick={() => setMore(true)} className="flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] text-ink-400" aria-haspopup="dialog">
            <MoreHorizontal className="size-5" strokeWidth={1.8} />More
          </button>
        </div>
      </nav>
      {more && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="More">
          <div className="absolute inset-0 bg-ink-900/30 animate-fade-in" onClick={() => setMore(false)} />
          <div className="absolute bottom-0 inset-x-0 rounded-t-3xl bg-cream-50 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-pop">
            <div className="flex items-center justify-between px-2 pb-2">
              <p className="font-semibold">More</p>
              <button onClick={() => setMore(false)} className="p-2 rounded-xl hover:bg-cream-200" aria-label="Close"><X className="size-5" /></button>
            </div>
            {[NAV[4], ...SECONDARY].map((i) => (
              <Link key={i.to} to={i.to} className="flex items-center gap-3 h-12 px-3 rounded-xl hover:bg-cream-200 text-[15px]"><i.icon className="size-5 text-ink-500" strokeWidth={1.8} />{i.label}</Link>
            ))}
            <button onClick={doLogout} className="w-full flex items-center gap-3 h-12 px-3 rounded-xl hover:bg-cream-200 text-[15px] text-clay-600"><LogOut className="size-5" strokeWidth={1.8} />Log out</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AppLayout() {
  return <PlanProvider><Shell /></PlanProvider>;
}
