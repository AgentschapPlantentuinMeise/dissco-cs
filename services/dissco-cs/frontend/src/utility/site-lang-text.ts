import { disscoCSConfig } from '../dissco-cs-config';
import { InstitutionDto, ManualSummaryDto, SitePageLang, firstFilledLang } from '@dissco-cs/shared-types';

export const LANGUAGES = disscoCSConfig.supportedLanguages;

export function defaultLang(currentLanguage: string): SitePageLang {
  return (LANGUAGES.find(lang => lang.code === currentLanguage)?.code ?? LANGUAGES[0].code) as SitePageLang;
}

// Fallback chain for dissco-cs' own per-language string fields (SitePageLang -> string), as
// opposed to Madoc's array-based MadocInternationalString (see utility/locale-text.ts for that).
export function siteLangText(field: Partial<Record<SitePageLang, string>> | undefined, lang: string, fallback: string): string {
  if (!field) return fallback;
  return field[lang as SitePageLang] || firstFilledLang(field) || fallback;
}

/**
 * An institution's name as site management shows it, in a table cell, a select option and as the
 * value its column sorts on (so the order matches the text).
 * @param institution the institution (InstitutionDto)
 * @param lang the site language (i18n.language)
 * @param inactiveText the word for "inactive" (t('sm_institution_inactive')), added after the name of
 *   an inactive institution: it is hidden on the public site but can still be linked to a form.
 * Returns: the name in that language, else in any filled language, else "#<id>"; "Name (inactive)"
 *   for an inactive institution when inactiveText is given.
 */
export function institutionLabel(
  institution: Pick<InstitutionDto, 'id' | 'name'> & { isActive?: boolean },
  lang: string,
  inactiveText?: string
): string {
  const name = siteLangText(institution.name, lang, `#${institution.id}`);
  return inactiveText && institution.isActive === false ? `${name} (${inactiveText})` : name;
}

/**
 * A manual's title as site management shows it, in a table cell, a select option and as the
 * value its column sorts on (so the order matches the text).
 * @param manual the manual (ManualSummaryDto)
 * @param lang the site language (i18n.language)
 * Returns: the title in that language, else in any filled language, else "#<id>".
 */
export function manualLabel(manual: Pick<ManualSummaryDto, 'id' | 'title'>, lang: string): string {
  return siteLangText(manual.title, lang, `#${manual.id}`);
}
