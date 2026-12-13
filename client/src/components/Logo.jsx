import { Link } from 'react-router-dom';

export function LogoMark({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-sage-500" />
      <path d="M9 12.5c0-1.4 1.1-2.5 2.5-2.5h9c1.4 0 2.5 1.1 2.5 2.5V19a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5v-6.5Z" fill="none" stroke="#FBF8F3" strokeWidth="2" />
      <circle cx="13.5" cy="16" r="1.3" fill="#FBF8F3" />
      <circle cx="18.5" cy="16" r="1.3" fill="#FBF8F3" />
      <ellipse cx="16" cy="19.6" rx="2" ry="1.4" fill="#FBF8F3" />
    </svg>
  );
}

export function Logo({ to = '/', className = '' }) {
  return (
    <Link to={to} className={`inline-flex items-center gap-2.5 font-display text-[1.35rem] font-semibold tracking-tight text-ink-900 ${className}`} aria-label="PetPocket home">
      <LogoMark />
      PetPocket
    </Link>
  );
}
