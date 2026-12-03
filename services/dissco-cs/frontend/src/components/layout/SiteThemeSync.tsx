import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { siteThemeQueries } from '../../api/queries/site-theme';
import { siteImageQueries } from '../../api/queries/site-images';
import { siteImagesApi } from '../../api/cs-client/site-images';
import { applySiteColors, cacheSiteColors } from '../../utility/site-colors';
import { currentInitialIcon } from '../../utility/site-icon';
import { useSiteName } from '../../hooks/use-site-name';

// Keeps the page in line with the site's own palette, name and icon: on load, and right after an
// admin saves or resets them (the mutations invalidate these queries).
export function SiteThemeSync() {
  const { data, isSuccess } = useQuery(siteThemeQueries.get());
  const siteName = useSiteName();
  const { data: images } = useQuery(siteImageQueries.list());
  const icon = images?.find(image => image.key === 'icon');

  useEffect(() => {
    if (!isSuccess) {
      return;
    }
    applySiteColors(data.colors);
    cacheSiteColors(data.colors);
  }, [data, isSuccess]);

  useEffect(() => {
    document.title = siteName;
  }, [siteName]);

  // Runs after the palette effect above, so --cs-primary already holds the site's own colour (or
  // the default when it has none). The home-screen icon only for an uploaded one: iOS does not
  // accept an SVG there and then falls back to a screenshot of the page.
  useEffect(() => {
    if (icon) {
      const url = siteImagesApi.fileUrl('icon', icon.updatedAt);
      setHeadLink('icon', url);
      setHeadLink('apple-touch-icon', url);
    } else {
      setHeadLink('icon', currentInitialIcon(siteName));
      setHeadLink('apple-touch-icon', null);
    }
  }, [icon, siteName, data]);

  return null;
}

// Sets (or with null removes) the one <link rel="..."> in <head>.
function setHeadLink(rel: string, href: string | null): void {
  let link = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!href) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
}
