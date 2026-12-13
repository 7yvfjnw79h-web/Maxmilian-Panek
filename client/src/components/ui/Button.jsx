import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

const variants = {
  primary: 'bg-sage-600 text-white hover:bg-sage-700 shadow-[0_1px_0_rgb(255_255_255/0.15)_inset,0_1px_2px_rgb(38_37_31/0.12)]',
  secondary: 'bg-white text-ink-900 border border-cream-300 hover:border-cream-400 hover:bg-cream-50',
  soft: 'bg-sage-50 text-sage-700 hover:bg-sage-100',
  ghost: 'text-ink-700 hover:bg-cream-200',
  danger: 'bg-clay-500 text-white hover:bg-clay-600',
  'danger-ghost': 'text-clay-600 hover:bg-clay-50',
};
const sizes = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-xl',
  md: 'h-11 px-4 text-[15px] gap-2 rounded-xl',
  lg: 'h-12 px-6 text-base gap-2 rounded-2xl',
  icon: 'size-10 rounded-xl justify-center',
};

export function Button({ variant = 'primary', size = 'md', loading, disabled, className = '', children, to, href, icon: Icon, ...rest }) {
  const cls = `inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none select-none whitespace-nowrap ${variants[variant]} ${sizes[size]} ${className}`;
  const content = (
    <>
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className={size === 'sm' ? 'size-4' : 'size-[18px]'} aria-hidden /> : null}
      {children}
    </>
  );
  if (to) return <Link to={to} className={cls} {...rest}>{content}</Link>;
  if (href) return <a href={href} className={cls} {...rest}>{content}</a>;
  return (
    <button className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest} type={rest.type || 'button'}>
      {content}
    </button>
  );
}
