import { useRef } from 'react';
import { Camera, X } from 'lucide-react';

export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';
export const MAX_PHOTO = 5 * 1024 * 1024;

export function validatePhoto(file) {
  if (!file) return null;
  if (!PHOTO_ACCEPT.split(',').includes(file.type)) return 'Please choose a JPG, PNG or WebP image.';
  if (file.size > MAX_PHOTO) return 'That photo is larger than 5 MB.';
  return null;
}

// Circular photo picker with preview.
export function PhotoPicker({ preview, onPick, onClear, label = 'Add photo', size = 'size-32' }) {
  const ref = useRef(null);
  return (
    <div className="flex flex-col items-center gap-3">
      <button type="button" onClick={() => ref.current?.click()} className={`relative ${size} rounded-[2rem] overflow-hidden border-2 border-dashed ${preview ? 'border-transparent' : 'border-cream-400 hover:border-sage-400'} bg-cream-50 grid place-items-center transition group`} aria-label={preview ? 'Change photo' : label}>
        {preview ? <img src={preview} alt="" className="absolute inset-0 size-full object-cover" /> : (
          <span className="flex flex-col items-center gap-1.5 text-ink-400 group-hover:text-sage-700 text-sm"><Camera className="size-6" strokeWidth={1.6} />{label}</span>
        )}
      </button>
      <input ref={ref} type="file" accept={PHOTO_ACCEPT} className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
      {preview && onClear && (
        <button type="button" onClick={onClear} className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-clay-600"><X className="size-3.5" />Remove photo</button>
      )}
    </div>
  );
}
