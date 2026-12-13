import { Stethoscope, Syringe, Scissors, Pill, UtensilsCrossed, HeartPulse, Check, Repeat, Pencil, Trash2, Mail, Bell } from 'lucide-react';
import { REMINDER_CATEGORIES, dayLabel, timeLabel, reminderStatus, REPEAT } from '../lib/format.js';
import { Badge } from './ui';

export const CATEGORY_ICON = { vet: Stethoscope, vaccination: Syringe, grooming: Scissors, medication: Pill, feeding: UtensilsCrossed, general: HeartPulse };
const ICON_TONE = { sage: 'bg-sage-50 text-sage-700', lav: 'bg-lav-50 text-lav-600', honey: 'bg-honey-50 text-honey-600', clay: 'bg-clay-50 text-clay-600', neutral: 'bg-cream-200 text-ink-500' };

export function CategoryIcon({ category, className = 'size-10' }) {
  const Icon = CATEGORY_ICON[category] || HeartPulse;
  const tone = REMINDER_CATEGORIES[category]?.tone || 'neutral';
  return <span className={`grid place-items-center rounded-xl shrink-0 ${ICON_TONE[tone]} ${className}`}><Icon className="size-[18px]" strokeWidth={1.8} /></span>;
}

export function ReminderRow({ r, onToggle, onEdit, onDelete, showPet = true, canEdit = true }) {
  const status = reminderStatus(r);
  return (
    <li className={`group flex items-center gap-3 sm:gap-4 py-3.5 ${r.completed ? 'opacity-60' : ''}`}>
      {canEdit && onToggle ? (
        <button
          onClick={() => onToggle(r)}
          className={`grid place-items-center size-6 shrink-0 rounded-full border-2 transition ${r.completed ? 'bg-sage-500 border-sage-500 text-white' : 'border-cream-400 hover:border-sage-500 text-transparent hover:text-sage-300'}`}
          aria-label={r.completed ? `Mark "${r.title}" as not done` : `Mark "${r.title}" as done`}
        >
          <Check className="size-3.5" strokeWidth={3} />
        </button>
      ) : null}
      <CategoryIcon category={r.category} />
      <div className="min-w-0 flex-1">
        <p className={`font-medium truncate ${r.completed ? 'line-through decoration-ink-300' : ''}`}>{r.title}</p>
        <p className="text-sm text-ink-500 flex flex-wrap items-center gap-x-2">
          {showPet && <span>{r.petName}</span>}
          {showPet && <span className="text-ink-300">·</span>}
          <span>{REMINDER_CATEGORIES[r.category]?.label}</span>
          {r.repeatFrequency && r.repeatFrequency !== 'none' && <span className="inline-flex items-center gap-1 text-ink-400" title={REPEAT[r.repeatFrequency]}><Repeat className="size-3" />{r.repeatFrequency}</span>}
          {r.notification === 'email' && <Mail className="size-3 text-ink-400" aria-label="Email notification" />}
          {r.notification === 'in_app' && <Bell className="size-3 text-ink-400" aria-label="In-app notification" />}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-medium">{dayLabel(r.scheduledAt)}</p>
        <p className="text-xs text-ink-400">{timeLabel(r.scheduledAt)}</p>
      </div>
      <Badge tone={status.tone} className="hidden sm:inline-flex w-20 justify-center">{status.label}</Badge>
      {canEdit && (onEdit || onDelete) && (
        <div className="flex sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
          {onEdit && <button onClick={() => onEdit(r)} className="p-2 rounded-lg text-ink-400 hover:text-ink-900 hover:bg-cream-200" aria-label={`Edit "${r.title}"`}><Pencil className="size-4" /></button>}
          {onDelete && <button onClick={() => onDelete(r)} className="p-2 rounded-lg text-ink-400 hover:text-clay-600 hover:bg-clay-50" aria-label={`Delete "${r.title}"`}><Trash2 className="size-4" /></button>}
        </div>
      )}
    </li>
  );
}
