import type { ProductImage, Result } from '../types';
import { fail, generateUuid, PRODUCT_IMAGE_BUCKET, requireClient } from '../lib/supabase';
import { validateImageFile } from '../lib/validation';
import { mapImageRow } from './products';

/**
 * Product image pipeline
 * ----------------------
 * 1. Validate type/extension/size in the browser (bucket also enforces MIME + 5 MB).
 * 2. Re-encode to WebP (JPEG fallback): full size max 1600 px, thumbnail max 600 px.
 *    Re-encoding also strips EXIF/GPS metadata.
 * 3. Upload both files to  products/<productId>/<uuid>.<ext>  (unique, never overwritten).
 * 4. Insert or update the product_images row (lowest display_order = primary image;
 * a product can have up to MAX_PRODUCT_IMAGES images).
 * 5. Only after the row is saved are the previous files deleted. If the row
 *    write fails, the just-uploaded files are deleted, so no orphans remain.
 */

const FULL_MAX = 1600;
const THUMB_MAX = 600;
const QUALITY = 0.85;

interface Encoded {
  blob: Blob;
  ext: 'webp' | 'jpg';
  width: number;
  height: number;
}

async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    throw Object.assign(new Error('This file could not be read as an image.'), { code: 'BAD_IMAGE' });
  }
}

function encode(bitmap: ImageBitmap, maxSide: number): Promise<Encoded> {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas is not available in this browser.'));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);

  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), type, QUALITY));

  return toBlob('image/webp').then(async (webp) => {
    // Some browsers silently return PNG when WebP encoding is unsupported.
    if (webp && webp.type === 'image/webp') return { blob: webp, ext: 'webp' as const, width, height };
    const jpg = await toBlob('image/jpeg');
    if (!jpg) throw new Error('Image encoding failed.');
    return { blob: jpg, ext: 'jpg' as const, width, height };
  });
}

export async function processImage(file: Blob): Promise<{ full: Encoded; thumb: Encoded }> {
  const bitmap = await loadBitmap(file);
  try {
    const full = await encode(bitmap, FULL_MAX);
    const thumb = await encode(bitmap, THUMB_MAX);
    if (full.blob.size > 5 * 1024 * 1024) {
      throw Object.assign(new Error('Image is still larger than 5 MB after optimisation.'), { code: 'TOO_LARGE' });
    }
    return { full, thumb };
  } finally {
    bitmap.close();
  }
}

               /** Maximum number of images a single product can have. */
export const MAX_PRODUCT_IMAGES = 8;

/**
 * Uploads one image and links it to the product.
 *  - `current` given: that row is updated in place (replace) and its old files are deleted afterwards.
 *  - otherwise a new row is inserted at `displayOrder`.
 */
async function uploadImage(
  productId: string,
  file: Blob,
  opts: { current?: ProductImage; displayOrder: number },
): Promise<Result<ProductImage>> {
  const { current, displayOrder } = opts;
  let uploaded: string[] = [];
  try {
    const db = requireClient();
    const bucket = db.storage.from(PRODUCT_IMAGE_BUCKET);
    const { full, thumb } = await processImage(file);
    const key = generateUuid();
    const fullPath = `products/${productId}/${key}.${full.ext}`;
    const thumbPath = `products/${productId}/${key}_thumb.${thumb.ext}`;
    const upOpts = (b: Encoded) => ({
      contentType: b.ext === 'webp' ? 'image/webp' : 'image/jpeg',
      cacheControl: '31536000',
      upsert: false,
    });

    const up1 = await bucket.upload(fullPath, full.blob, upOpts(full));
    if (up1.error) return fail(up1.error, storageMessage(up1.error));
    uploaded.push(fullPath);
    const up2 = await bucket.upload(thumbPath, thumb.blob, upOpts(thumb));
    if (up2.error) {
      await bucket.remove(uploaded);
      return fail(up2.error, storageMessage(up2.error));
    }
    uploaded.push(thumbPath);

    const row = {
      product_id: productId,
      image_url: bucket.getPublicUrl(fullPath).data.publicUrl,
      thumb_url: bucket.getPublicUrl(thumbPath).data.publicUrl,
      storage_path: fullPath,
      thumb_path: thumbPath,
      width: full.width,
      height: full.height,
      byte_size: full.blob.size,
      display_order: displayOrder,
    };
    const write = current
      ? await db.from('product_images').update(row).eq('id', current.id).select().single()
      : await db.from('product_images').insert({ id: generateUuid(), ...row }).select().single();
    if (write.error) {
      await bucket.remove(uploaded);
      return fail(write.error, 'The image uploaded but could not be linked to the product. Nothing was changed.');
    }
    uploaded = [];

    // Replace succeeded: remove the previous files (best effort).
    const old = [current?.storagePath, current?.thumbPath].filter(Boolean) as string[];
    if (old.length) await bucket.remove(old);
    return { ok: true, data: mapImageRow(write.data) };
  } catch (err) {
    if (uploaded.length) {
      try {
        await requireClient().storage.from(PRODUCT_IMAGE_BUCKET).remove(uploaded);
      } catch {
        /* ignore cleanup failure */
      }
    }
    const e = err as { code?: string; message?: string };
    if (e?.code === 'BAD_IMAGE' || e?.code === 'TOO_LARGE') return { ok: false, error: e.message || 'Invalid image.', code: e.code };
    return fail(err, 'Image upload failed.');
  }
}

/** Validates and appends an image to a product at the given display position. */
export async function addProductImage(productId: string, file: File, displayOrder: number): Promise<Result<ProductImage>> {
  const invalid = validateImageFile(file);
  if (invalid) return { ok: false, error: invalid, code: 'INVALID_FILE' };
  return uploadImage(productId, file, { displayOrder });
}

/** For blobs that are already validated (legacy import). Replaces `current` or becomes the primary image. */
export async function uploadPrimary(productId: string, file: Blob, current?: ProductImage): Promise<Result<ProductImage>> {
  return uploadImage(productId, file, { current, displayOrder: current?.displayOrder ?? 0 });
}

/**
 * Persists a new image order (index 0 = primary). display_order is unique per
 * product, so rows that move are first parked at 1000+ and then given their
 * final value; this avoids transient duplicates.
 */
export async function reorderProductImages(ordered: ProductImage[]): Promise<Result<null>> {
  try {
    const db = requireClient();
    const moving = ordered.map((img, i) => ({ img, i })).filter(({ img, i }) => img.displayOrder !== i);
    if (moving.length === 0) return { ok: true, data: null };
    for (const { img, i } of moving) {
      const { error } = await db.from('product_images').update({ display_order: 1000 + i }).eq('id', img.id);
      if (error) return fail(error, 'Could not change the photo order.');
    }
    for (const { img, i } of moving) {
      const { error } = await db.from('product_images').update({ display_order: i }).eq('id', img.id);
      if (error) return fail(error, 'Could not change the photo order.');
    }
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not change the photo order.');
  }
}

/** Removes the image row first, then the files. */
export async function removeProductImage(image: ProductImage): Promise<Result<null>> {
  try {
    const db = requireClient();
    const { error } = await db.from('product_images').delete().eq('id', image.id);
    if (error) return fail(error, 'Could not remove image.');
    const paths = [image.storagePath, image.thumbPath].filter(Boolean) as string[];
    if (paths.length) await db.storage.from(PRODUCT_IMAGE_BUCKET).remove(paths);
    return { ok: true, data: null };
  } catch (err) {
    return fail(err, 'Could not remove image.');
  }
}

/** Converts a legacy base64 data URL (old localStorage cache) to a Blob. */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob | null> {
  if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(dataUrl)) return null;
  try {
    const res = await fetch(dataUrl);
    return await res.blob();
  } catch {
    return null;
  }
}

function storageMessage(err: { message?: string; statusCode?: string | number }): string {
  const msg = err?.message || '';
  if (/bucket not found/i.test(msg)) return 'The image storage bucket does not exist yet. Run the database migration.';
  if (/mime|type/i.test(msg)) return 'This image type is not allowed.';
  if (/size|large|exceed/i.test(msg)) return 'The image is too large.';
  if (/row-level security|unauthori[sz]ed|403/i.test(msg)) return 'You do not have permission to upload images.';
  return 'Image upload failed.';
}
