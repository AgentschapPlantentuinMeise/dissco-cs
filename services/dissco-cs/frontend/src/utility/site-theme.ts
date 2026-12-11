import { getSiteSlug } from '../api/slug';
import { SITE_COLOR_KEYS, SiteColors } from '@dissco-cs/shared-types';

// The last known value of something that shapes every page (palette, logo, header photos),
// remembered per site in localStorage. A page load can then use it straight away instead of
// waiting for the request -- which otherwise shows the default first and swaps it a moment later.
const cacheKey = (name: string) => `dissco-cs:${name}:${getSiteSlug()}`;

export function writeSiteCache(name: string, value: unknown): void {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(cacheKey(name));
    } else {
      localStorage.setItem(cacheKey(name), JSON.stringify(value));
    }
  } catch {
    // Storage blocked (private mode, policy): the value then simply arrives with the request.
  }
}

export function readSiteCache<T>(name: string): T | undefined {
  try {
    const stored = localStorage.getItem(cacheKey(name));
    return stored ? (JSON.parse(stored) as T) : undefined;
  } catch {
    return undefined;
  }
}

// Sets the site's palette on <html>, overriding the defaults from default-site-colors.json; every
// Tailwind token cs-* reads these variables. null removes the overrides, so the defaults return.
export function applySiteColors(colors: SiteColors | null): void {
  const style = document.documentElement.style;
  for (const key of SITE_COLOR_KEYS) {
    if (colors) {
      style.setProperty(`--cs-${key}`, colors[key]);
    } else {
      style.removeProperty(`--cs-${key}`);
    }
  }
}

// The last palette is remembered per site, so a page load can apply it before the theme request
// returns -- otherwise a site with its own palette would flash the default colors on every load.
const CACHE_NAME = 'site-colors';

export function cacheSiteColors(colors: SiteColors | null): void {
  writeSiteCache(CACHE_NAME, colors);
}

export function readCachedSiteColors(): SiteColors | null {
  return readSiteCache<SiteColors>(CACHE_NAME) ?? null;
}

// The browser-tab icon of a site that has not uploaded one: the first letter of its name, white on
// a rounded square in the site's primary colour, so every site gets its own icon without a file.
// A data URL, because the letter and colour differ per site and change when an admin edits them.
export function initialIcon(siteName: string, color: string): string {
  // Array.from splits by code point, so a name starting with an accented letter or an emoji keeps
  // the whole character instead of half of a surrogate pair.
  const letter = Array.from(siteName.trim())[0]?.toLocaleUpperCase() ?? '';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="14" fill="${escapeXml(color)}"/>` +
    `<text x="32" y="44" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-weight="700" font-size="36" fill="white">${escapeXml(letter)}</text>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// initialIcon in the colour the page shows right now: the site's own primary colour once its
// palette is applied, else the default.
export function currentInitialIcon(siteName: string): string {
  const primary = getComputedStyle(document.documentElement).getPropertyValue('--cs-primary').trim();
  return initialIcon(siteName, primary);
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
