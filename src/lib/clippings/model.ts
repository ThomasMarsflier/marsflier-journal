export const MAX_CLIPPINGS = 12;
export const MAX_CLIPPING_NOTE = 240;

export type ClippingRef = {
  kind: "entry" | "guest" | "answer";
  id: string;
  note: string;
};

export type Clipping = ClippingRef & {
  title: string;
  author: string;
  excerpt: string;
  href: string;
};

export const isClippingId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
export const clippingKey = ({ kind, id }: ClippingRef) => kind + ":" + id;

export function normalizeClippingRef(value: unknown): ClippingRef | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { kind, id, note = "" } = value as Record<string, unknown>;
  if ((kind !== "entry" && kind !== "guest" && kind !== "answer") || !isClippingId(id) || typeof note !== "string") return null;
  if (note.includes("\u0000") || Array.from(note.trim()).length > MAX_CLIPPING_NOTE) return null;
  return { kind, id: id.toLowerCase(), note: note.trim() };
}

// Strict validation, stable ordering, and refs-only serialization for draft/publication.
export function normalizeClippingRefs(value: unknown): ClippingRef[] | null {
  if (!Array.isArray(value) || value.length > MAX_CLIPPINGS) return null;
  const keys = new Set<string>();
  const items: ClippingRef[] = [];
  for (const item of value) {
    const ref = normalizeClippingRef(item);
    if (!ref) return null;
    const key = clippingKey(ref);
    if (keys.has(key)) return null;
    keys.add(key);
    items.push(ref);
  }
  return items;
}
