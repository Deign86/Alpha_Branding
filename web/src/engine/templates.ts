import { TEMPLATE_TYPES, decode, isOneOf } from './photo.ts';

// The branding templates: the company's own, and those somebody imported, which this browser keeps (IndexedDB).

export interface Template {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** Missing on the built-in one, which comes with the page. */
  readonly file?: File;
}

export const CLASSIC: Template = { id: 'alpha_premier_classic', name: 'Alpha Premier Classic', width: 2938, height: 2463 };
const ACTIVE = 'template';
const classicUrl = new URL('../../../src/Alpha.Branding/Assets/alpha_branding.png', import.meta.url).href;

export const dimensions = ({ width, height }: Template) => `${width} × ${height} px`;

export function aspectRatio({ width, height }: Template): string {
  const ratio = width / height;
  const near = (wanted: number, by: number) => Math.abs(ratio - wanted) < by;
  if (near(1.2, 0.015)) return '6:5 (1.20:1) • Official Ratio';
  if (near(16 / 9, 0.02)) return '16:9 • Widescreen';
  if (near(4 / 3, 0.02)) return '4:3 • Standard';
  if (near(1, 0.02)) return '1:1 • Square';
  return `${ratio.toFixed(2)}:1 • Preserved Ratio`;
}

export async function openTemplate(template: Template): Promise<ImageBitmap> {
  if (template.file) return decode(template.file);
  const answer = await fetch(classicUrl);
  if (!answer.ok) throw new Error(`The template did not arrive (${answer.status}).`);
  return createImageBitmap(await answer.blob());
}

export async function readTemplate(file: File): Promise<Template> {
  if (!isOneOf(TEMPLATE_TYPES, file)) throw new Error('Unsupported image format. Please select a PNG, JPG, JFIF, BMP or WEBP image.');
  const picture = await decode(file);
  const { width, height } = picture;
  picture.close();
  return { id: `tpl_${crypto.randomUUID()}`, name: file.name.replace(/\.[^.]*$/, '') || file.name, width, height, file };
}

// What is kept. A browser that keeps nothing (a private window) still has the built-in template, and the others until
// the page is closed.

export const keptTemplates = () => store<Template[]>('readonly', (templates) => templates.getAll());
export const keepTemplate = (template: Template) => store('readwrite', (templates) => templates.put(template));
export const forgetTemplate = (id: string) => store('readwrite', (templates) => templates.delete(id));

export function activeTemplate(): string {
  try {
    return localStorage.getItem(ACTIVE) ?? CLASSIC.id;
  } catch {
    return CLASSIC.id;
  }
}

export function keepActive(id: string): void {
  try {
    localStorage.setItem(ACTIVE, id);
  } catch {
    // Kept until the page is closed.
  }
}

function store<Result>(mode: IDBTransactionMode, ask: (templates: IDBObjectStore) => IDBRequest<Result>): Promise<Result> {
  return new Promise((done, fail) => {
    const opening = indexedDB.open('branding-studio', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('templates', { keyPath: 'id' });
    opening.onerror = () => fail(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      const change = database.transaction('templates', mode);
      const request = ask(change.objectStore('templates'));
      change.oncomplete = () => {
        database.close();
        done(request.result);
      };
      change.onabort = () => {
        database.close();
        fail(change.error);
      };
    };
  });
}
