import i18n from '../i18n';
import { changeLanguage } from './change-language';
import { reportClientError } from '../api/cs-client/client-errors';
import { userProfileApi } from '../api/cs-client/user-profile';
import { getCurrentUser } from '../api/jwt';

const RELOADED_AT_KEY = 'cs-reloaded-after-release-at';
const MIN_INTERVAL_MS = 10 * 1000;

/**
 * Reloads the page once when a lazily loaded page's file is missing. After a release, a tab that was
 * already open still holds the old index.html, which names files the new release no longer has;
 * opening such a page fails. A reload fetches the new index.html (Vite's documented fix,
 * the 'vite:preloadError' event). At most once per 10 s: when a reload does not help, the error goes
 * on to the page's error boundary instead of reloading forever.
 * Input: none.
 * Returns: nothing.
 */
export function reloadAfterRelease(): void {
  window.addEventListener('vite:preloadError', event => {
    const last = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0);
    if (Date.now() - last < MIN_INTERVAL_MS) {
      return;
    }
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
    event.preventDefault();
    window.location.reload();
  });
}

// Runs once per page load. That covers logging in as well: the login page ends with a full reload.
// A preferred language wins over a choice in the navbar, which only lasts until this page load. It
// is written to the cookie too, so the next page starts in the right language straight away.
export function recordVisit(): void {
  if (!getCurrentUser()) return;
  userProfileApi
    .visit()
    .then(({ preferredLanguage }) => {
      if (preferredLanguage) changeLanguage(i18n, preferredLanguage);
    })
    .catch(err => reportClientError(err, 'action'));
}
