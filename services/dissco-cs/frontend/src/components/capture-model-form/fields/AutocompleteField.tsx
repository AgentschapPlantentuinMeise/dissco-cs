import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldProps } from './registry';
import { reportClientError } from '../../../api/cs-client/client-errors';
import { CompletionItem, completionText, optionsForLanguage } from './autocomplete-option';

type AutocompleteValue = { uri: string; label: string; resource_class?: string };

// Mirrors madoc-ts's AutocompleteField: `dataSource` is a URL with a `%` placeholder that gets
// replaced by the typed query, fetched directly (no auth — term-proxy is a public site endpoint),
// expecting back `{ completions: CompletionItem[] }`.
export function AutocompleteField({ field, path, onChange }: FieldProps) {
  const dataSource = field.dataSource;
  const placeholder = field.placeholder;
  const value: AutocompleteValue | undefined = field.value;
  const { i18n } = useTranslation();

  const [query, setQuery] = useState(value?.label ?? '');
  const [options, setOptions] = useState<CompletionItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const abortRef = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    setQuery(value?.label ?? '');
  }, [value?.uri]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  // No vocabulary endpoint configured on this field — fall back to the original plain input.
  if (!dataSource) {
    return (
      <input
        type="text"
        className="w-full border border-line-strong rounded px-2 py-1 text-[0.9rem]"
        value={field.value ?? ''}
        onChange={e => onChange(path, e.target.value)}
      />
    );
  }

  const search = (text: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        const url = dataSource.replace('%', encodeURIComponent(text));
        const res = await fetch(url, { signal: controller.signal });
        const body: { completions: CompletionItem[] } = await res.json();
        const completions = optionsForLanguage(body.completions ?? [], i18n.language);
        // Some sources (e.g. Nager.Date's AvailableCountries) ignore the query and always return
        // everything — filter client-side so typing still narrows the list down.
        const filtered = text
          ? completions.filter(o => completionText(o, i18n.language).toLowerCase().includes(text.toLowerCase()))
          : completions;
        setOptions(filtered);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') {
          reportClientError(e, 'action');
          setOptions([]);
        }
      } finally {
        setLoading(false);
      }
    }, 300);
  };

  const handleInputChange = (text: string) => {
    setQuery(text);
    setOpen(true);
    if (value) onChange(path, undefined);
    search(text);
  };

  const selectOption = (option: CompletionItem) => {
    setQuery(completionText(option, i18n.language));
    setOpen(false);
    onChange(path, { uri: option.uri, label: option.label, resource_class: option.resource_class });
  };

  return (
    <div className="relative">
      <input
        type="text"
        className="w-full border border-line-strong rounded px-2 py-1 text-[0.9rem]"
        placeholder={placeholder}
        value={query}
        onChange={e => handleInputChange(e.target.value)}
        onFocus={() => query && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && (loading || options.length > 0) && (
        <ul className="absolute z-10 w-full bg-surface border border-line-strong rounded mt-1 max-h-56 overflow-y-auto shadow">
          {loading && <li className="px-2 py-1 text-[0.85rem] text-muted">Zoeken...</li>}
          {!loading &&
            options.map(option => (
              <li
                key={option.uri}
                className="px-2 py-1 text-[0.9rem] cursor-pointer hover:bg-surface-muted"
                onMouseDown={() => selectOption(option)}
              >
                {completionText(option, i18n.language)}
                {option.resource_class && (
                  <span className="ml-1 text-[0.78rem] text-muted">({option.resource_class})</span>
                )}
                {typeof option.description === 'string' && option.description && (
                  <div className="text-[0.78rem] text-muted truncate">{option.description}</div>
                )}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
