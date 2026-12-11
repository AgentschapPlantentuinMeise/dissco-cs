const urnRegex = /urn:madoc:(collection|manifest|canvas|user|site|project):([0-9]+)/;

export function parseUrn<T extends { type: string; id: number }>(urn: string) {
  const [, type, id] = urn.match(urnRegex) || [];

  if (type && id) {
    return { id: Number(id), type: `${type}` } as T;
  }

  return undefined;
}

// IIIF canvas JSON isn't modeled as a shared type -- this is the only place that reaches into
// its structure, doing its own narrow, defensive traversal down to the image service's id.
type IIIFAnnotationBody = { id?: string; '@id'?: string; service?: unknown };

export function getImageServiceId(canvas: unknown): string | undefined {
  const items = (canvas as { items?: unknown[] } | undefined)?.items;
  const annotationItems = (items?.[0] as { items?: unknown[] } | undefined)?.items;
  const annotation = annotationItems?.[0] as { body?: unknown } | undefined;
  const rawBody = annotation?.body;
  const body = (Array.isArray(rawBody) ? rawBody[0] : rawBody) as IIIFAnnotationBody | undefined;
  const rawService = body?.service;
  const service = (Array.isArray(rawService) ? rawService[0] : rawService) as IIIFAnnotationBody | undefined;
  return service?.id || service?.['@id'];
}

// crypto.randomUUID() only exists in secure contexts (https/localhost); this dev
// deployment is served over plain http, so fall back to crypto.getRandomValues,
// which is available everywhere.
export function generateUUID(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
