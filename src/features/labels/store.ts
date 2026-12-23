/**
 * Personal labels: a QR sticker holds only an opaque id; the name stays in this browser.
 * Storage: localStorage "sightline.labels" = { version: 1, labels: [{ id, name }] }.
 */
import { z } from 'zod';
import { newId } from '../../lib/ids';

export const LABEL_PREFIX = 'sightline-label:v1:';
export const NAME_MAX = 60;
const KEY = 'sightline.labels';

const StoreSchema = z.object({
  version: z.literal(1),
  labels: z.array(z.object({ id: z.string().min(1), name: z.string().min(1).max(NAME_MAX) })),
});
export type Label = z.infer<typeof StoreSchema>['labels'][number];

export function loadLabels(): Label[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? StoreSchema.parse(JSON.parse(raw)).labels : [];
  } catch {
    return [];
  }
}

/** False when the browser refused to save (storage full or blocked). */
export function saveLabels(labels: Label[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, labels }));
    return true;
  } catch {
    return false;
  }
}

export function createLabel(name: string): Label {
  return { id: newId(), name };
}

export type LabelMatch =
  { kind: 'known'; label: Label } | { kind: 'unknown' } | { kind: 'foreign' };

/** What a scanned QR code means. Anything without our prefix is just text and is never opened. */
export function matchLabel(text: string, labels: readonly Label[]): LabelMatch {
  if (!text.startsWith(LABEL_PREFIX)) return { kind: 'foreign' };
  const id = text.slice(LABEL_PREFIX.length);
  const label = labels.find((l) => l.id === id);
  return label ? { kind: 'known', label } : { kind: 'unknown' };
}
