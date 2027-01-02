// The names of the branded files: FileNameGenerator of the desktop apps.

export type MediaKind = 'image' | 'video';

export const DEFAULT_PREFIX = 'AlphaPremier_Photo';
const LONGEST = 120;
// Exports are often shared with Windows users, so Windows device names stay off-limits.
const RESERVED = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/;

const trimEnd = (value: string) => value.replace(/[ .]+$/, '');

export function sanitize(value: string, fallback = DEFAULT_PREFIX): string {
  let clean = (value.trim() || fallback).replace(/[/\\:*?"<>|\u0000-\u001f\u007f-\u009f]/g, '');
  clean = trimEnd(clean.trim()).replace(/^\.+/, '');
  const stem = clean.replace(/\.[^.]*$/, '').toUpperCase();
  if (!clean || RESERVED.test(stem)) clean = fallback;
  return trimEnd([...clean].slice(0, LONGEST).join('')) || fallback;
}

export function fileName(prefix: string, index: number, total: number, kind: MediaKind = 'image'): string {
  const number = String(index + 1).padStart(total >= 100 ? 3 : 2, '0');
  const suffix = `_${number}.${kind === 'video' ? 'mp4' : 'jpg'}`;
  return trimEnd([...sanitize(prefix)].slice(0, LONGEST - suffix.length).join('')) + suffix;
}

export const zipName = (prefix: string) => `${sanitize(prefix)}_Export.zip`;
