import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileUp, FileText, Image as ImageIcon, Download, Eye, Trash2, Pencil, Search, UploadCloud, FolderOpen } from 'lucide-react';
import { useApi } from '../../lib/useApi.js';
import { api, qs } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { usePlan } from '../../context/PlanContext.jsx';
import { Button, EmptyState, ErrorState, Skeleton, Modal, ConfirmDialog, TextField, SelectField, Badge } from '../../components/ui';
import { PageHeader } from '../../components/PageHeader.jsx';
import { UpgradeNotice } from '../../components/UpgradeNotice.jsx';
import { DOC_CATEGORIES, dateShort, fileSize } from '../../lib/format.js';

const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';
const MAX = 10 * 1024 * 1024;

function expiryBadge(date) {
  if (!date) return null;
  const days = (new Date(date) - new Date()) / 86400_000;
  if (days < 0) return <Badge tone="clay">Expired {dateShort(date)}</Badge>;
  if (days < 30) return <Badge tone="honey">Expires {dateShort(date)}</Badge>;
  return <Badge>Expires {dateShort(date)}</Badge>;
}

const DocForm = (props) => (props.open ? <DocFormInner {...props} /> : null);

function DocFormInner({ open, onClose, pets, doc, defaultPetId, onSaved }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState(() => doc
    ? { title: doc.title, petId: doc.petId, category: doc.category, expirationDate: doc.expirationDate || '' }
    : { title: '', petId: defaultPetId || pets[0]?.id || '', category: 'vaccination', expirationDate: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  const pick = (f) => {
    if (!f) return;
    if (!ACCEPT.split(',').includes(f.type)) return setErrors({ file: 'Only PDF, JPG, PNG or WebP files are supported.' });
    if (f.size > MAX) return setErrors({ file: 'Files can be at most 10 MB.' });
    setErrors({});
    setFile(f);
    if (!form.title) setForm((x) => ({ ...x, title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120) }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!doc && !file) errs.file = 'Choose a file to upload';
    if (!form.title?.trim()) errs.title = 'Give the document a title';
    if (!form.petId) errs.petId = 'Choose a pet';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (doc) {
        await api.patch(`/documents/${doc.id}`, { ...form, title: form.title.trim(), expirationDate: form.expirationDate || null });
        toast.success('Document updated');
      } else {
        const fd = new FormData();
        fd.append('petId', form.petId); fd.append('title', form.title.trim()); fd.append('category', form.category);
        if (form.expirationDate) fd.append('expirationDate', form.expirationDate);
        fd.append('file', file);
        await api.post('/documents', fd);
        toast.success('Document uploaded');
      }
      onSaved(); onClose();
    } catch (err) { toast.error(err.message); setErrors(err.fields || {}); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={doc ? 'Edit document' : 'Upload document'} description={doc ? undefined : 'PDF, JPG, PNG or WebP — up to 10 MB. Stored privately; only you can open it.'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="doc-form" loading={busy}>{doc ? 'Save' : 'Upload'}</Button></>}>
      <form id="doc-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {!doc && (
          <div className="sm:col-span-2">
            <button type="button" onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
              className={`w-full rounded-2xl border-2 border-dashed p-6 flex flex-col items-center gap-2 text-center transition ${drag ? 'border-sage-400 bg-sage-50' : errors.file ? 'border-clay-500' : 'border-cream-400 hover:border-sage-400 bg-white'}`}>
              <UploadCloud className="size-7 text-sage-600" strokeWidth={1.6} />
              {file ? <span className="text-sm"><strong>{file.name}</strong> · {fileSize(file.size)}</span> : <span className="text-sm text-ink-500"><span className="text-sage-700 font-medium">Choose a file</span> or drag it here</span>}
            </button>
            <input ref={fileRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
            {errors.file && <p className="mt-1.5 text-sm text-clay-600" role="alert">{errors.file}</p>}
          </div>
        )}
        <TextField className="sm:col-span-2" label="Title" value={form.title || ''} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} error={errors.title} maxLength={120} />
        <SelectField label="Pet" value={form.petId || ''} onChange={(e) => setForm((f) => ({ ...f, petId: e.target.value }))} error={errors.petId}>
          {pets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
        <SelectField label="Category" value={form.category || 'other'} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
          {Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </SelectField>
        <TextField className="sm:col-span-2" label="Expiration date" optional type="date" value={form.expirationDate || ''} onChange={(e) => setForm((f) => ({ ...f, expirationDate: e.target.value }))} hint="Useful for insurance policies and vaccination certificates." />
      </form>
    </Modal>
  );
}

export default function Documents() {
  const toast = useToast();
  const { plan, billing } = usePlan();
  const [params, setParams] = useSearchParams();
  const pet = params.get('pet') || '';
  const category = params.get('category') || '';
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const { data, error, loading, reload } = useApi(`/documents${qs({ pet, category, q: debounced })}`);
  const pets = useApi('/pets');
  const ownedPets = (pets.data?.pets ?? []).filter((p) => p.role === 'owner');
  const [form, setForm] = useState({ open: params.get('upload') === '1', doc: null });
  const [preview, setPreview] = useState(null);
  const [del, setDel] = useState(null);
  const setParam = (k, v) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); p.delete('upload'); setParams(p, { replace: true }); };
  const isPlus = plan === 'plus';
  const planKnown = !!billing;
  const docs = data?.documents ?? [];

  return (
    <div className="animate-fade-up">
      <PageHeader title="Documents" description="Vaccination records, invoices, insurance and adoption papers — private to you."
        actions={isPlus && <Button icon={FileUp} onClick={() => setForm({ open: true, doc: null })} disabled={!ownedPets.length}>Upload</Button>} />

      {planKnown && !isPlus && (
        <div className="mb-6"><UpgradeNotice title="Keep every document in one place">The document organizer is part of PetPocket Plus. {docs.length > 0 && 'Your existing documents stay available below.'}</UpgradeNotice></div>
      )}

      {(isPlus || docs.length > 0) && (
        <div className="flex flex-col sm:flex-row gap-2 mb-5">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-400" />
            <input className="input pl-10" placeholder="Search documents" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search documents" />
          </div>
          <SelectField className="sm:w-40" value={pet} onChange={(e) => setParam('pet', e.target.value)} aria-label="Filter by pet">
            <option value="">All pets</option>
            {ownedPets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectField>
          <SelectField className="sm:w-48" value={category} onChange={(e) => setParam('category', e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </SelectField>
        </div>
      )}

      {error ? <ErrorState error={error} onRetry={reload} /> : loading && !data ? (
        <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : docs.length === 0 ? (
        isPlus && <div className="card"><EmptyState icon={FolderOpen} title={q || pet || category ? 'No matching documents' : 'No documents yet'}
          action={!q && !pet && !category && (ownedPets.length ? <Button icon={FileUp} onClick={() => setForm({ open: true, doc: null })}>Upload a document</Button> : <Button to="/app/pets/new">Add a pet first</Button>)}>
          {q || pet || category ? 'Try a different search or filter.' : 'Upload vaccination records, vet invoices, insurance policies or adoption papers.'}
        </EmptyState></div>
      ) : (
        <ul className="card divide-y divide-cream-200">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-4 p-4 sm:px-6">
              <span className={`grid place-items-center size-11 rounded-xl shrink-0 ${d.mimeType === 'application/pdf' ? 'bg-clay-50 text-clay-600' : 'bg-lav-50 text-lav-600'}`}>
                {d.mimeType === 'application/pdf' ? <FileText className="size-5" strokeWidth={1.7} /> : <ImageIcon className="size-5" strokeWidth={1.7} />}
              </span>
              <div className="min-w-0 flex-1">
                <button onClick={() => setPreview(d)} className="font-medium truncate block max-w-full text-left hover:underline">{d.title}</button>
                <p className="text-sm text-ink-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{d.petName}</span><span className="text-ink-300">·</span><span>{DOC_CATEGORIES[d.category]}</span>
                  <span className="text-ink-300 hidden sm:inline">·</span><span className="hidden sm:inline">{fileSize(d.sizeBytes)} · Added {dateShort(d.createdAt)}</span>
                  {expiryBadge(d.expirationDate)}
                </p>
              </div>
              <div className="flex items-center">
                <button onClick={() => setPreview(d)} className="p-2 rounded-lg text-ink-400 hover:text-ink-900 hover:bg-cream-200" aria-label={`Preview ${d.title}`}><Eye className="size-4" /></button>
                <a href={`${d.fileUrl}?download=1`} className="p-2 rounded-lg text-ink-400 hover:text-ink-900 hover:bg-cream-200" aria-label={`Download ${d.title}`}><Download className="size-4" /></a>
                <button onClick={() => setForm({ open: true, doc: d })} className="hidden sm:block p-2 rounded-lg text-ink-400 hover:text-ink-900 hover:bg-cream-200" aria-label={`Edit ${d.title}`}><Pencil className="size-4" /></button>
                <button onClick={() => setDel(d)} className="p-2 rounded-lg text-ink-400 hover:text-clay-600 hover:bg-clay-50" aria-label={`Delete ${d.title}`}><Trash2 className="size-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <DocForm open={form.open && isPlus} onClose={() => { setForm({ open: false, doc: null }); setParam('upload', ''); }} doc={form.doc} pets={ownedPets} defaultPetId={pet} onSaved={reload} />
      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.title} description={preview && `${preview.petName} · ${DOC_CATEGORIES[preview.category]}`} size="lg"
        footer={preview && <><Button variant="secondary" onClick={() => { setForm({ open: true, doc: preview }); setPreview(null); }} icon={Pencil}>Edit details</Button><Button href={`${preview.fileUrl}?download=1`} icon={Download}>Download</Button></>}>
        {preview && (preview.mimeType === 'application/pdf'
          ? <iframe src={preview.fileUrl} title={preview.title} className="w-full h-[60dvh] rounded-xl border border-cream-300 bg-white" />
          : <img src={preview.fileUrl} alt={preview.title} className="w-full max-h-[60dvh] object-contain rounded-xl bg-cream-200" />)}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete document?" description={`"${del?.title}" will be permanently deleted from PetPocket.`}
        onConfirm={async () => { try { await api.del(`/documents/${del.id}`); toast.success('Document deleted'); reload(); } catch (e) { toast.error(e.message); throw e; } }} />
    </div>
  );
}
