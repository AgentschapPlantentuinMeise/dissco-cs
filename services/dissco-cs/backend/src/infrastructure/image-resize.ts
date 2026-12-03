import sharp from 'sharp';

// An admin may upload up to 3 MB, but a logo shows at most 160 px high and a header photo on half
// a banner: every visitor would download the full file. So each upload is shrunk once, when saved.
// 'logo' at a higher quality, so text in a logo stays sharp.
const SHRINK = {
  logo: { maxSide: 800, quality: 90 },
  photo: { maxSide: 2000, quality: 80 },
} as const;

// The browser-tab icon is also a phone's home-screen icon (apple-touch-icon), which wants a square
// PNG: iOS ignores WebP there. 192 px is the largest size browsers ask for.
const ICON_SIDE = 192;

export type ImageKind = keyof typeof SHRINK | 'icon';

/**
 * An uploaded image made to fit its use. A phone photo is turned upright using its EXIF
 * orientation, and the EXIF data itself (GPS included) is dropped; transparency is kept.
 * @param buffer the uploaded JPEG, PNG or WebP, already checked by checkUpload/readUpload
 * @param kind 'logo' (fits within 800 × 800 px) or 'photo' (fits within 2000 × 2000 px), both
 *   WebP and never enlarged; or 'icon': exactly 192 × 192 px as PNG, a non-square image centred
 *   on a transparent square instead of cropped.
 * Returns: the new file as { mimeType, buffer }.
 */
export async function shrinkImage(buffer: Buffer, kind: ImageKind): Promise<{ mimeType: string; buffer: Buffer }> {
  const image = sharp(buffer).rotate();
  if (kind === 'icon') {
    const icon = await image
      .resize({ width: ICON_SIDE, height: ICON_SIDE, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    return { mimeType: 'image/png', buffer: icon };
  }

  const { maxSide, quality } = SHRINK[kind];
  const shrunk = await image
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
  return { mimeType: 'image/webp', buffer: shrunk };
}
