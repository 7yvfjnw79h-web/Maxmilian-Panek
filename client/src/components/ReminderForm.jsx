import { useState } from 'react';
import { addDays, setHours, setMinutes } from 'date-fns';
import { Modal, Button, TextField, TextArea, SelectField } from './ui';
import { REMINDER_CATEGORIES, REPEAT, NOTIFY, toLocalInput, fromLocalInput } from '../lib/format.js';
import { api } from '../lib/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { Link } from 'react-router-dom';

const defaultTime = () => toLocalInput(setMinutes(setHours(addDays(new Date(), 1), 9), 0).toISOString());

// Create or edit a reminder. `pets` should be the pets the user can edit.
// The form mounts only while open, so its state always starts fresh.
export function ReminderForm(props) {
  return props.open ? <ReminderFormInner {...props} /> : null;
}

function ReminderFormInner({ open, onClose, onSaved, pets, reminder, defaultPetId, defaultDate }) {
  const toast = useToast();
  const editing = !!reminder;
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [upgrade, setUpgrade] = useState('');
  const [form, setForm] = useState(() => (reminder ? {
      petId: reminder.petId, title: reminder.title, description: reminder.description || '', category: reminder.category,
      scheduledAt: toLocalInput(reminder.scheduledAt), repeatFrequency: reminder.repeatFrequency, notification: reminder.notification,
    } : {
      petId: defaultPetId || pets[0]?.id || '', title: '', description: '', category: 'vet',
      scheduledAt: defaultDate ? toLocalInput(setHours(defaultDate, 9).toISOString()) : defaultTime(),
      repeatFrequency: 'none', notification: 'in_app',
    }));

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.petId) errs.petId = 'Choose a pet';
    if (!form.title?.trim()) errs.title = 'Give this reminder a title';
    if (!form.scheduledAt) errs.scheduledAt = 'Choose a date and time';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true); setUpgrade('');
    const payload = { ...form, title: form.title.trim(), scheduledAt: fromLocalInput(form.scheduledAt) };
    try {
      const r = editing ? await api.patch(`/reminders/${reminder.id}`, payload) : await api.post('/reminders', payload);
      toast.success(editing ? 'Reminder updated' : 'Reminder created');
      onSaved?.(r.reminder);
      onClose();
    } catch (err) {
      if (err.status === 402) setUpgrade(err.message);
      else { setErrors(err.fields || {}); toast.error(err.message); }
    } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit reminder' : 'New reminder'} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="reminder-form" loading={busy}>{editing ? 'Save changes' : 'Create reminder'}</Button>
      </>
    }>
      {pets.length === 0 ? (
        <p className="text-ink-500">Add a pet first, then you can create reminders for them. <Link to="/app/pets/new" className="link" onClick={onClose}>Add a pet</Link></p>
      ) : (
        <form id="reminder-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          {upgrade && <div role="alert" className="sm:col-span-2 rounded-xl bg-lav-50 text-lav-600 text-sm px-4 py-3">{upgrade} <Link to="/app/billing" className="underline font-medium" onClick={onClose}>See Plus</Link></div>}
          <TextField className="sm:col-span-2" label="Title" value={form.title || ''} onChange={set('title')} error={errors.title} placeholder="e.g. Annual check-up" maxLength={120} autoFocus />
          <SelectField label="Pet" value={form.petId || ''} onChange={set('petId')} error={errors.petId}>
            {pets.map((p) => <option key={p.id} value={p.id}>{p.name}{p.role !== 'owner' ? ` (shared)` : ''}</option>)}
          </SelectField>
          <SelectField label="Category" value={form.category || 'vet'} onChange={set('category')}>
            {Object.entries(REMINDER_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </SelectField>
          <TextField className="sm:col-span-2" label="Date & time" type="datetime-local" value={form.scheduledAt || ''} onChange={set('scheduledAt')} error={errors.scheduledAt} />
          <SelectField label="Repeat" value={form.repeatFrequency || 'none'} onChange={set('repeatFrequency')}>
            {Object.entries(REPEAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </SelectField>
          <SelectField label="Notify me" value={form.notification || 'in_app'} onChange={set('notification')}>
            {Object.entries(NOTIFY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </SelectField>
          <TextArea className="sm:col-span-2" label="Notes" optional value={form.description || ''} onChange={set('description')} placeholder="Dosage, clinic address, things to bring…" maxLength={2000} />
        </form>
      )}
    </Modal>
  );
}
