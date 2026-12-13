import { useId } from 'react';

export function Field({ label, hint, error, optional, children, className = '' }) {
  const id = useId();
  const child = typeof children === 'function' ? children({ id, invalid: !!error, describedBy: error ? `${id}-err` : hint ? `${id}-hint` : undefined }) : children;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label} {optional && <span className="font-normal text-ink-400">(optional)</span>}
        </label>
      )}
      {child}
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-clay-600">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-400">{hint}</p>
      ) : null}
    </div>
  );
}

// Convenience wrappers that wire label/error to the control.
export function TextField({ label, hint, error, optional, className, ...props }) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} className={className}>
      {({ id, invalid, describedBy }) => <input id={id} className="input" aria-invalid={invalid} aria-describedby={describedBy} {...props} />}
    </Field>
  );
}

export function TextArea({ label, hint, error, optional, className, rows = 3, ...props }) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} className={className}>
      {({ id, invalid, describedBy }) => <textarea id={id} rows={rows} className="input resize-y min-h-[5rem] leading-relaxed" aria-invalid={invalid} aria-describedby={describedBy} {...props} />}
    </Field>
  );
}

export function SelectField({ label, hint, error, optional, className, children, ...props }) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} className={className}>
      {({ id, invalid, describedBy }) => (
        <select id={id} className="input appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%236e6a60%22 stroke-width=%221.8%22 viewBox=%220 0 24 24%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-no-repeat bg-[right_0.85rem_center] pr-10" aria-invalid={invalid} aria-describedby={describedBy} {...props}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <label htmlFor={id} className="text-[15px] font-medium text-ink-900 cursor-pointer">{label}</label>
        {description && <p className="text-sm text-ink-500 mt-0.5">{description}</p>}
      </div>
      <button
        id={id}
        role="switch"
        type="button"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 mt-0.5 h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-sage-500' : 'bg-cream-400'}`}
      >
        <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </button>
    </div>
  );
}

// Pill group used for small choice sets (filters, species, permission).
export function Segmented({ value, onChange, options, label, size = 'md' }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-cream-200/70">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`${size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-9 px-3.5 text-sm'} rounded-xl font-medium transition-all ${value === o.value ? 'bg-white text-ink-900 shadow-[var(--shadow-soft)]' : 'text-ink-500 hover:text-ink-900'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
