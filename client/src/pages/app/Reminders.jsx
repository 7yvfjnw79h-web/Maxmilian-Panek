import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek, eachDayOfInterval, isToday, subMonths } from 'date-fns';
import { CalendarPlus, ChevronLeft, ChevronRight, List, CalendarDays, CalendarClock, Search } from 'lucide-react';
import { useApi } from '../../lib/useApi.js';
import { api, qs } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Button, EmptyState, ErrorState, Skeleton, Segmented, ConfirmDialog, SelectField } from '../../components/ui';
import { ReminderForm } from '../../components/ReminderForm.jsx';
import { ReminderRow } from '../../components/ReminderRow.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { REMINDER_CATEGORIES, dayLabel } from '../../lib/format.js';

const DOT = { vet: 'bg-sage-500', vaccination: 'bg-lav-400', grooming: 'bg-honey-600', medication: 'bg-clay-500', feeding: 'bg-sage-300', general: 'bg-ink-300' };

function groupByDay(list) {
  const groups = [];
  for (const r of list) {
    const key = format(new Date(r.scheduledAt), 'yyyy-MM-dd');
    const g = groups.at(-1);
    if (g?.key === key) g.items.push(r); else groups.push({ key, label: dayLabel(r.scheduledAt), date: r.scheduledAt, items: [r] });
  }
  return groups;
}

export default function Reminders() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'list';
  const status = params.get('status') || 'upcoming';
  const pet = params.get('pet') || '';
  const category = params.get('category') || '';
  const [q, setQ] = useState('');
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [form, setForm] = useState({ open: false, reminder: null, date: null });
  const [del, setDel] = useState(null);

  const setParam = (k, v) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };

  const pets = useApi('/pets');
  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const listPath = view === 'list'
    ? `/reminders${qs({ status, pet, category, q: q.trim() || undefined })}`
    : `/reminders${qs({ status: 'all', pet, category, from: gridStart.toISOString(), to: new Date(gridEnd.getTime() + 1).toISOString(), limit: 500 })}`;
  const { data, error, loading, reload } = useApi(listPath);

  const editablePets = (pets.data?.pets ?? []).filter((p) => p.role !== 'viewer');
  const roleOf = (petId) => pets.data?.pets.find((p) => p.id === petId)?.role;

  const toggle = async (r) => {
    try {
      const res = await api.post(`/reminders/${r.id}/complete`, { completed: !r.completed });
      toast.success(res.next ? `Done — next one scheduled for ${dayLabel(res.next.scheduledAt)}` : r.completed ? 'Marked as not done' : 'Marked as done');
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const days = useMemo(() => eachDayOfInterval({ start: gridStart, end: gridEnd }), [gridStart.getTime(), gridEnd.getTime()]); // eslint-disable-line
  const reminders = data?.reminders ?? [];
  const dayItems = reminders.filter((r) => isSameDay(new Date(r.scheduledAt), selectedDay));

  return (
    <div className="animate-fade-up">
      <PageHeader title="Reminders" description="Appointments, medication and routines for all your pets."
        actions={<Button icon={CalendarPlus} onClick={() => setForm({ open: true, reminder: null, date: view === 'calendar' ? selectedDay : null })} disabled={pets.loading}>New reminder</Button>} />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
        <Segmented value={view} onChange={(v) => setParam('view', v === 'list' ? '' : v)} label="View" options={[{ value: 'list', label: <span className="inline-flex items-center gap-1.5"><List className="size-4" />List</span> }, { value: 'calendar', label: <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" />Calendar</span> }]} />
        {view === 'list' && <Segmented value={status} onChange={(v) => setParam('status', v === 'upcoming' ? '' : v)} label="Status" options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'completed', label: 'Completed' }, { value: 'all', label: 'All' }]} />}
        <div className="flex gap-2 lg:ml-auto">
          <SelectField className="flex-1 lg:w-40" value={pet} onChange={(e) => setParam('pet', e.target.value)} aria-label="Filter by pet">
            <option value="">All pets</option>
            {pets.data?.pets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectField>
          <SelectField className="flex-1 lg:w-44" value={category} onChange={(e) => setParam('category', e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {Object.entries(REMINDER_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </SelectField>
        </div>
      </div>

      {error ? <ErrorState error={error} onRetry={reload} /> : view === 'list' ? (
        <div className="card p-4 sm:p-6">
          <div className="relative max-w-xs mb-2">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-400" />
            <input className="input pl-10 h-10 py-2" placeholder="Search reminders" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search reminders" />
          </div>
          {loading && !data ? <div className="space-y-3 mt-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div> : reminders.length === 0 ? (
            <EmptyState icon={CalendarClock} title={status === 'upcoming' ? 'No upcoming reminders' : 'Nothing here'}
              action={status === 'upcoming' && editablePets.length > 0 && <Button variant="soft" icon={CalendarPlus} onClick={() => setForm({ open: true, reminder: null })}>Create a reminder</Button>}>
              {pet || category || q ? 'Try clearing the filters.' : status === 'upcoming' ? 'Add vet visits, vaccinations, grooming or daily medication and we’ll keep track.' : 'Completed and past reminders will appear here.'}
            </EmptyState>
          ) : (
            <div className="space-y-5 mt-3">
              {groupByDay(reminders).map((g) => (
                <div key={g.key}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-400 pt-2">{g.label}{!['Today', 'Tomorrow', 'Yesterday'].includes(g.label) && ` · ${format(new Date(g.date), 'yyyy')}`}</p>
                  <ul className="divide-y divide-cream-200">
                    {g.items.map((r) => {
                      const can = r.role !== 'viewer';
                      return <ReminderRow key={r.id} r={r} canEdit={can} onToggle={toggle} onEdit={(x) => setForm({ open: true, reminder: x })} onDelete={setDel} />;
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="card p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">{format(month, 'MMMM yyyy')}</h2>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={() => { const t = new Date(); setMonth(startOfMonth(t)); setSelectedDay(t); }}>Today</Button>
                <button onClick={() => setMonth(subMonths(month, 1))} className="p-2 rounded-lg hover:bg-cream-200" aria-label="Previous month"><ChevronLeft className="size-5" /></button>
                <button onClick={() => setMonth(addMonths(month, 1))} className="p-2 rounded-lg hover:bg-cream-200" aria-label="Next month"><ChevronRight className="size-5" /></button>
              </div>
            </div>
            <div className="grid grid-cols-7 text-center text-xs font-medium text-ink-400 mb-1">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="py-1.5">{d}</div>)}
            </div>
            <div className={`grid grid-cols-7 gap-1 ${loading ? 'opacity-60' : ''} transition-opacity`} role="grid">
              {days.map((d) => {
                const items = reminders.filter((r) => isSameDay(new Date(r.scheduledAt), d));
                const sel = isSameDay(d, selectedDay);
                return (
                  <button key={d.toISOString()} onClick={() => setSelectedDay(d)} role="gridcell" aria-selected={sel}
                    aria-label={`${format(d, 'd MMMM')}, ${items.length} reminder${items.length === 1 ? '' : 's'}`}
                    className={`min-h-16 sm:min-h-24 rounded-xl p-1.5 sm:p-2 text-left flex flex-col transition ${sel ? 'bg-sage-50 ring-2 ring-sage-300' : 'hover:bg-cream-100'} ${isSameMonth(d, month) ? '' : 'opacity-40'}`}>
                    <span className={`text-xs sm:text-sm font-medium grid place-items-center size-6 sm:size-7 rounded-full ${isToday(d) ? 'bg-sage-600 text-white' : ''}`}>{format(d, 'd')}</span>
                    <span className="mt-1 hidden sm:flex flex-col gap-0.5 w-full">
                      {items.slice(0, 2).map((r) => (
                        <span key={r.id} className={`text-[11px] leading-tight truncate rounded-md px-1.5 py-0.5 bg-white border border-cream-300 ${r.completed ? 'line-through text-ink-400' : ''}`}>
                          <span className={`inline-block size-1.5 rounded-full mr-1 align-middle ${DOT[r.category]}`} />{r.title}
                        </span>
                      ))}
                      {items.length > 2 && <span className="text-[11px] text-ink-400 px-1">+{items.length - 2} more</span>}
                    </span>
                    <span className="sm:hidden mt-1 flex gap-0.5 flex-wrap">{items.slice(0, 4).map((r) => <span key={r.id} className={`size-1.5 rounded-full ${DOT[r.category]}`} />)}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="card p-5 sm:p-6 self-start">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{format(selectedDay, 'EEEE, d MMMM')}</h2>
              <Button size="sm" variant="soft" icon={CalendarPlus} onClick={() => setForm({ open: true, reminder: null, date: selectedDay })}>Add</Button>
            </div>
            {dayItems.length === 0 ? <p className="py-8 text-sm text-ink-400 text-center">No reminders on this day.</p> : (
              <ul className="divide-y divide-cream-200 mt-2">
                {dayItems.map((r) => <ReminderRow key={r.id} r={r} canEdit={roleOf(r.petId) !== 'viewer'} onToggle={toggle} onEdit={(x) => setForm({ open: true, reminder: x })} onDelete={setDel} />)}
              </ul>
            )}
          </div>
        </div>
      )}

      <ReminderForm open={form.open} onClose={() => setForm({ open: false, reminder: null, date: null })} reminder={form.reminder} defaultDate={form.date}
        pets={editablePets} defaultPetId={pet || undefined} onSaved={reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete reminder?" description={`"${del?.title}" will be permanently deleted.${del?.repeatFrequency !== 'none' ? ' Future repeats won’t be created.' : ''}`}
        onConfirm={async () => { try { await api.del(`/reminders/${del.id}`); toast.success('Reminder deleted'); reload(); } catch (e) { toast.error(e.message); throw e; } }} />
    </div>
  );
}
