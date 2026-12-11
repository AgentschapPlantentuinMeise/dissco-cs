// One option as madoc-ts's term-proxy returns it. `description` and `language` are passed through
// unchanged from the external source, so their shape depends on what the term configuration maps.
export type CompletionItem = {
  uri: string;
  label: string;
  resource_class?: string;
  description?: unknown;
  language?: unknown;
};

/**
 * Returns the text to show for an option in the user's language.
 * Madoc's term-proxy has no translations path, so a term configuration can map "Path to language" to
 * an object of translations (e.g. countries.dev `translations`: { "nl": "België", "fr": "Belgique" }).
 * Madoc's own UI ignores `language`, so this keeps Madoc working while we show the translation.
 * @param option the completion from the term-proxy
 * @param language the user's i18next language, e.g. "nl" or "nl-BE"
 * Returns: the translation for `language` (or its root, "nl" for "nl-BE"); otherwise `option.label`,
 * also when `language` is a plain language code as Madoc intends.
 */
export function completionText(option: CompletionItem, language: string): string {
  const translations = option.language;
  if (translations && typeof translations === 'object' && !Array.isArray(translations)) {
    const byLanguage = translations as Record<string, unknown>;
    const text = byLanguage[language] ?? byLanguage[language.split('-')[0]];
    if (typeof text === 'string' && text) return text;
  }
  return option.label;
}

/**
 * Keeps one option per `uri`, in the user's language, for sources that return one row per language
 * (e.g. a Wikidata query mapping "Path to language" to a language code: { uri: "BE", label: "België",
 * language: "nl" }, and the same uri again for "fr", "de", ...). Per uri the preference is the exact
 * language, then its root ("nl" for "nl-BE"), then "en", then the first row, so a country without a
 * name in the user's language still shows up.
 * @param options the completions from the term-proxy, in the source's order
 * @param language the user's i18next language, e.g. "nl" or "nl-BE"
 * Returns: the options unchanged when none has a language code as text; otherwise one option per uri,
 * in the order each uri first appears.
 */
export function optionsForLanguage(options: CompletionItem[], language: string): CompletionItem[] {
  if (!options.some(o => typeof o.language === 'string')) return options;

  const preference = [language, language.split('-')[0], 'en'];
  const rank = (option: CompletionItem) => {
    const index = typeof option.language === 'string' ? preference.indexOf(option.language) : -1;
    return index === -1 ? preference.length : index;
  };

  const best = new Map<string, CompletionItem>();
  for (const option of options) {
    const current = best.get(option.uri);
    if (!current || rank(option) < rank(current)) best.set(option.uri, option);
  }
  return [...best.values()];
}
