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
