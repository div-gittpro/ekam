import type { Result } from '../types';
import { fail, generateUuid, PRODUCT_IMAGE_BUCKET, requireClient } from '../lib/supabase';
import { validateImageFile } from '../lib/validation';
import { processImage } from './images';

export interface HeroSlide {
  id: string;
  imageUrl: string;
  storagePath: string | null;
  alt: string;
  caption: string;
  displayOrder: number;
  isActive: boolean;
}

export const MAX_HERO_SLIDES = 12;

/* eslint-disable @typescript-eslint/no-explicit-any */
const map = (r: any): HeroSlide => ({
  id: r.id,
  imageUrl: r.image_url,
  storagePath: r.storage_path ?? null,
  alt: r.alt || '',
  caption: r.caption || '',
  displayOrder: Number(r.display_order ?? 0),
  isActive: Boolean(r.is_active),
});

const isMissingTable = (code?: string) => ['PGRST205', '42P01'].includes(code || '');
const NOT_SET_UP = 'Home banner slides are not set up yet. Run supabase/migrations/20261118000400_hero_slides.sql in the Supabase SQL Editor.';

/** Active slides for the storefront. Returns [] (not an error) if the table does not exist yet. */
export async function fetchHeroSlides(): Promise<HeroSlide[]> {
  try {
    const { data, error } = await requireClient()
      .from('hero_slides')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) return [];
    return (data || []).map(map);
  } catch {
    return [];
  }
}

export async function listHeroSlides(): Promise<Result<HeroSlide[]>> {
  try {
    const { data, error } = await requireClient()
      .from('hero_slides')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) {
      if (isMissingTable(error.code)) return { ok: false, error: NOT_SET_UP, code: 'SCHEMA_OUTDATED' };
      return fail(error, 'Could not load the banner slides.');
    }
    return { ok: true, data: (data || []).map(map) };
  } catch (err) {
    return fail(err, 'Could not load the banner slides.');
  }
}

/** Resizes to WebP (max 1600 px), uploads to hero/, then saves the slide at the end of the list. */
export async function addHeroSlide(file: File, displayOrder: number): Promise<Result<HeroSlide>> {
  const invalid = validateImageFile(file);
  if (invalid) return { ok: false, error: invalid };
  const db = requireClient();
  const bucket = db.storage.from(PRODUCT_IMAGE_BUCKET);
  let path = '';
  try {
    const { full } = await processImage(file);
    path = `hero/${generateUuid()}.${full.ext}`;
    const up = await bucket.upload(path, full.blob, {
      contentType: full.ext === 'webp' ? 'image/webp' : 'image/jpeg',
      cacheControl: '31536000',
      upsert: false,
    });
    if (up.error) {
      if (/row-level security|unauthori[sz]ed|403/i.test(up.error.message || '')) return { ok: false, error: NOT_SET_UP };
      return fail(up.error, 'The photo could not be uploaded.');
    }
    const { data, error } = await db
      .from('hero_slides')
      .insert({
        image_url: bucket.getPublicUrl(path).data.publicUrl,
        storage_path: path,
        alt: file.name.replace(/\.[^.]+$/, '').replace(/[_\-.]+/g, ' ').trim().slice(0, 200),
        display_order: displayOrder,
        is_active: true,
      })
      .select()
      .single();
    if (error) {
      await bucket.remove([path]);
      if (isMissingTable(error.code)) return { ok: false, error: NOT_SET_UP };
      return fail(error, 'The photo uploaded but could not be added to the banner.');
    }
    return { ok: true, data: map(data) };
  } catch (err) {
    if (path) await bucket.remove([path]).catch(() => {});
    const e = err as { code?: string; message?: string };
    if (e?.code === 'BAD_IMAGE' || e?.code === 'TOO_LARGE') return { ok: false, error: e.message || 'Invalid image.' };
    return fail(err, 'The photo could not be uploaded.');
  }
}

export async function updateHeroSlide(id: string, patch: Partial<Pick<HeroSlide, 'alt' | 'caption' | 'isActive'>>): Promise<Result<null>> {
  const row: Record<string, unknown> = {};
  if (patch.alt !== undefined) row.alt = patch.alt.trim().slice(0, 200);
  if (patch.caption !== undefined) row.caption = patch.caption.trim().slice(0, 60);
  if (patch.isActive !== undefined) row.is_active = patch.isActive;
  try {
    const { error } = await requireClient().from('hero_slides').update(row).eq('id', id);
    if (error) return fail(error, 'Could not save the slide.');
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not save the slide.');
  }
}

/** Saves the order shown in the admin list (index 0 shows first). */
export async function reorderHeroSlides(ordered: HeroSlide[]): Promise<Result<null>> {
  try {
    const db = requireClient();
    for (let i = 0; i < ordered.length; i++) {
      if (ordered[i].displayOrder === i) continue;
      const { error } = await db.from('hero_slides').update({ display_order: i }).eq('id', ordered[i].id);
      if (error) return fail(error, 'Could not change the order.');
    }
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not change the order.');
  }
}

/** Deletes the slide, then its file (best effort). */
export async function deleteHeroSlide(slide: HeroSlide): Promise<Result<null>> {
  try {
    const db = requireClient();
    const { error } = await db.from('hero_slides').delete().eq('id', slide.id);
    if (error) return fail(error, 'Could not remove the slide.');
    if (slide.storagePath) await db.storage.from(PRODUCT_IMAGE_BUCKET).remove([slide.storagePath]);
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not remove the slide.');
  }
}
