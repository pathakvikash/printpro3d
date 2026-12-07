// Browser only: decode a photo, scale it to IMAGE_SIDE and re-encode as JPEG under IMAGE_TARGET, so every request stays below Vercel's 4.5 MB body limit.
import { IMAGE_PICK_MAX, IMAGE_SIDE, IMAGE_TARGET, fitSize } from './uploadRules.ts';

/** Returns a small JPEG File, or throws an Error whose message is safe to show the customer. */
export async function shrinkImage(f: File): Promise<File> {
  if (f.size > IMAGE_PICK_MAX) throw new Error('That photo is over 30 MB. Choose a smaller one.');
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(f);
  } catch {
    throw new Error('This photo could not be read (HEIC and some other formats are not supported). Please use a png, jpg or webp image.');
  }
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  if (!g) throw new Error('Your browser cannot prepare photos. Please try another browser.');
  let side = IMAGE_SIDE;
  for (let tries = 0; tries < 4; tries++, side = Math.round(side * 0.75)) {
    const { w, h } = fitSize(bmp.width, bmp.height, side);
    c.width = w;
    c.height = h;
    g.fillStyle = '#fff'; // JPEG has no transparency
    g.fillRect(0, 0, w, h);
    g.drawImage(bmp, 0, 0, w, h);
    for (const q of [0.85, 0.7]) {
      const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q));
      if (out && out.size <= IMAGE_TARGET) return new File([out], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    }
  }
  throw new Error('That photo is too detailed to shrink. Try a simpler one.');
}
