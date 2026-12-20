import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Images, Trash2 } from 'lucide-react';
import {
  addHeroSlide, deleteHeroSlide, listHeroSlides, MAX_HERO_SLIDES, reorderHeroSlides, updateHeroSlide, type HeroSlide,
} from '../services/hero';
import type { AdminContext } from './AdminApp';
import { Badge, Button, Card, EmptyState, ErrorBanner, Input, PageHeader, Spinner, useFeedback } from './ui';
import { useFileDrop } from './useFileDrop';

/** Text box that saves when it loses focus (module level so typing never remounts it). */
function SaveOnBlur({ label, value, maxLength, placeholder, onSave }: { label: string; value: string; maxLength: number; placeholder?: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-stone-600">{label}</span>
      <Input value={v} maxLength={maxLength} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} />
    </label>
  );
}

export function HeroPage({ ctx: _ctx }: { ctx: AdminContext }) {
  const { toast, confirm } = useFeedback();
  const [slides, setSlides] = useState<HeroSlide[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setError('');
    const res = await listHeroSlides();
    if (res.ok) setSlides(res.data);
    else {
      setError(res.error);
      setSlides((s) => s ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async (files: File[]) => {
    const room = MAX_HERO_SLIDES - (slides?.length ?? 0);
    if (room <= 0) return toast(`The banner can have at most ${MAX_HERO_SLIDES} photos.`, 'error');
    const batch = files.slice(0, room);
    let order = (slides ?? []).reduce((m, s) => Math.max(m, s.displayOrder), -1) + 1;
    let ok = 0;
    const problems: string[] = [];
    setUploading(batch.length);
    for (const f of batch) {
      const res = await addHeroSlide(f, order++);
      if (res.ok) ok += 1;
      else problems.push(`${f.name}: ${res.error}`);
      setUploading((n) => n - 1);
    }
    setUploading(0);
    if (files.length > batch.length) problems.push(`${files.length - batch.length} photo(s) not added: the limit is ${MAX_HERO_SLIDES}.`);
    if (ok) toast(`Added ${ok} photo${ok === 1 ? '' : 's'} to the banner.`);
    if (problems.length) toast(problems[0] + (problems.length > 1 ? ` (and ${problems.length - 1} more)` : ''), 'error');
    void load();
  };

  const drop = useFileDrop(upload, busy || uploading > 0);

  const move = async (from: number, to: number) => {
    if (!slides || to < 0 || to >= slides.length) return;
    const next = [...slides];
    const [s] = next.splice(from, 1);
    next.splice(to, 0, s);
    setSlides(next);
    setBusy(true);
    const res = await reorderHeroSlides(next);
    setBusy(false);
    if (!res.ok) toast(res.error, 'error');
    void load();
  };

  const patch = async (s: HeroSlide, p: Partial<Pick<HeroSlide, 'alt' | 'caption' | 'isActive'>>, message?: string) => {
    setSlides((cur) => cur?.map((x) => (x.id === s.id ? { ...x, ...p } : x)) ?? cur);
    const res = await updateHeroSlide(s.id, p);
    if (!res.ok) {
      toast(res.error, 'error');
      void load();
    } else if (message) toast(message);
  };

  const remove = async (s: HeroSlide) => {
    if (!(await confirm({ title: 'Remove this photo?', message: 'It will be taken out of the home page banner and deleted.', confirmLabel: 'Remove', danger: true }))) return;
    setBusy(true);
    const res = await deleteHeroSlide(s);
    setBusy(false);
    if (!res.ok) return toast(res.error, 'error');
    toast('Photo removed.');
    void load();
  };

  const activeCount = slides?.filter((s) => s.isActive).length ?? 0;

  return (
    <>
      <PageHeader
        title="Home banner"
        description="Photos in the arch on the home page. They change every 5 seconds, in the order shown here."
        actions={
          <Button
            variant="primary"
            onClick={() => fileRef.current?.click()}
            disabled={busy || uploading > 0 || (slides?.length ?? 0) >= MAX_HERO_SLIDES}
            icon={<ImagePlus className="w-4 h-4" />}
          >
            Add photos
          </Button>
        }
      />
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (files.length) void upload(files);
        }}
      />

      {error && <div className="mb-3"><ErrorBanner message={error} onRetry={load} /></div>}

      <Card>
        <div
          {...drop.bind}
          className={`m-3 rounded-lg border-2 border-dashed px-4 py-6 text-center text-sm transition-colors ${
            drop.dragging ? 'border-burgundy bg-burgundy/5 text-burgundy' : 'border-stone-300 bg-stone-50 text-stone-500'
          }`}
        >
          {uploading > 0
            ? `Uploading… ${uploading} left`
            : drop.dragging
              ? 'Drop to add these photos'
              : `Drag and drop photos here. Tall (portrait) photos fit the arch best. Up to ${MAX_HERO_SLIDES} photos.`}
        </div>

        {slides === null ? (
          <Spinner />
        ) : slides.length === 0 && !error ? (
          <EmptyState
            icon={<Images className="w-5 h-5" />}
            title="No banner photos yet"
            description="Until you add some, the home page shows the original banner photo."
          />
        ) : (
          <>
            {slides.length > 0 && activeCount === 0 && (
              <p className="mx-3 mb-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                All photos are hidden, so the home page shows the original banner photo.
              </p>
            )}
            <ul className="divide-y divide-stone-100">
              {slides.map((s, i) => (
                <li key={s.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start">
                  <div className={`relative h-36 w-28 shrink-0 overflow-hidden rounded-t-full border border-stone-200 bg-stone-100 ${s.isActive ? '' : 'opacity-50'}`}>
                    <img src={s.imageUrl} alt="" className="h-full w-full object-cover object-top" />
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-stone-900/70 px-1.5 text-[10px] text-white">{i + 1}</span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>{s.isActive ? <Badge tone="green">Showing</Badge> : <Badge>Hidden</Badge>}</div>
                    <SaveOnBlur label="Description for screen readers" value={s.alt} maxLength={200} placeholder="e.g. Woman in a red Banarasi silk saree" onSave={(v) => patch(s, { alt: v }, 'Saved.')} />
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-1.5 sm:flex-col">
                    <Button size="sm" variant="ghost" disabled={busy || i === 0} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} up`} icon={<ArrowUp className="w-3.5 h-3.5" />} />
                    <Button size="sm" variant="ghost" disabled={busy || i === slides.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move photo ${i + 1} down`} icon={<ArrowDown className="w-3.5 h-3.5" />} />
                    <Button size="sm" disabled={busy} onClick={() => patch(s, { isActive: !s.isActive })} icon={s.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}>
                      {s.isActive ? 'Hide' : 'Show'}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => remove(s)} aria-label={`Remove photo ${i + 1}`} icon={<Trash2 className="w-3.5 h-3.5 text-red-600" />} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}
