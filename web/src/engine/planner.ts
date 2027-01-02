import type { Crop } from './framing.ts';
import type { MediaKind } from './names.ts';

// Which photos share a frame. The same order of choices as the desktop apps: pairs somebody made, then portraits two by
// two, an odd portrait with the last landscape (or with itself), and the other landscapes alone.

export type LayoutMode = 'combine' | 'separate';

export interface Media {
  readonly id: string;
  readonly file: File;
  readonly kind: MediaKind;
}

export interface Plannable extends Media {
  readonly crop: Crop;
  readonly solo: boolean;
  readonly partner?: string;
  readonly portrait: boolean;
}

/** A photo and how it is framed. */
export interface Shot {
  readonly media: Media;
  readonly crop: Crop;
}

export type Plan =
  | { readonly type: 'photo'; readonly left: Shot; readonly solo: boolean }
  | { readonly type: 'pair'; readonly left: Shot; readonly right: Shot }
  | { readonly type: 'video'; readonly media: Media };

export function describe(plan: Plan): string {
  if (plan.type === 'video') return `Video: ${plan.media.file.name}`;
  const left = plan.left.media;
  if (plan.type === 'photo') return plan.solo ? `Solo: ${left.file.name}` : left.file.name;
  const right = plan.right.media;
  return left.id === right.id ? `Side-by-side: ${left.file.name}` : `Pair: ${left.file.name} + ${right.file.name}`;
}

export function planBatch(items: readonly Plannable[], mode: LayoutMode): Plan[] {
  const planned: { order: number; plan: Plan }[] = [];
  const order = new Map(items.map((item, index) => [item.id, index]));
  const at = (item: Plannable) => order.get(item.id) ?? 0;
  const shot = (item: Plannable): Shot => ({ media: item, crop: item.crop });
  const pair = (left: Plannable, right: Plannable) =>
    planned.push({ order: Math.min(at(left), at(right)), plan: { type: 'pair', left: shot(left), right: shot(right) } });
  const alone = (item: Plannable, solo: boolean) => planned.push({ order: at(item), plan: { type: 'photo', left: shot(item), solo } });

  const free: Plannable[] = [];
  const taken = new Set<string>();
  for (const item of items) {
    if (taken.has(item.id)) continue;
    if (item.kind === 'video') {
      planned.push({ order: at(item), plan: { type: 'video', media: item } });
    } else if (mode === 'separate' || item.solo) {
      alone(item, true);
    } else {
      const partner = items.find((other) => other.id === item.partner && other.partner === item.id && !other.solo && other.kind === 'image');
      if (partner) {
        pair(item, partner);
        taken.add(partner.id);
      } else {
        free.push(item);
      }
    }
  }

  const portraits = free.filter((item) => item.portrait);
  const landscapes = free.filter((item) => !item.portrait);
  for (let next = 0; next < portraits.length; next += 2) {
    const [left, right] = portraits.slice(next, next + 2);
    if (left) pair(left, right ?? landscapes.pop() ?? left);
  }
  for (const landscape of landscapes) alone(landscape, false);
  return planned.sort((a, b) => a.order - b.order).map(({ plan }) => plan);
}
