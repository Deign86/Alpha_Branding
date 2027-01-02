import { mkdir, readFile, writeFile } from 'node:fs/promises';
import type { App, Screen } from 'e2e';
import type { Browser } from '@e2e-dev/web';

export interface Fixtures {
  readonly app: App;
  readonly screen: Screen;
  readonly browser: Browser;
}

const FOLDER = '.e2e/photos';
const MANUAL = '../docs/manual/sample-photos';

/** The manual's drawn photos: two landscapes and two portraits. */
export const LIVING_ROOM = `${MANUAL}/02_Living_Room.jpg`;
export const KITCHEN = `${MANUAL}/03_Kitchen.jpg`;
export const BEDROOM = `${MANUAL}/04_Bedroom.jpg`;
/** An iPhone's kind of photo, 64 x 48: the Windows tests' own. */
export const HEIC = '../tests/Alpha.Branding.Tests/Fixtures/landscape-64x48.heic';
/** One second each. Blue with a tone, and red filmed sideways: 320 x 180 with "turn me" written in the file. */
export const WIDE_VIDEO = 'e2e/support/wide.mp4';
export const SIDEWAYS_VIDEO = 'e2e/support/sideways.mp4';

export async function open({ app, screen }: Pick<Fixtures, 'app' | 'screen'>): Promise<void> {
  await app.open('/');
  await screen.getByRole('button', 'SELECT MEDIA', { exact: true }).waitFor();
}

/** A JPEG or PNG made in the browser: what each paint does on a canvas of this size, in order. */
export async function paint(browser: Browser, name: string, width: number, height: number, paints: readonly (readonly [string, number, number, number, number])[]): Promise<string> {
  const data = await browser.evaluate(`(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: ${width}, height: ${height} });
    const context = canvas.getContext('2d');
    for (const [colour, ...box] of ${JSON.stringify(paints)}) { context.fillStyle = colour; context.fillRect(...box); }
    return canvas.toDataURL('image/${name.endsWith('.png') ? 'png' : 'jpeg'}', 1).split(',')[1];
  })()`);
  return keep(name, Buffer.from(String(data), 'base64'));
}

export const solid = (browser: Browser, name: string, colour: string, width: number, height: number) =>
  paint(browser, name, width, height, [[colour, 0, 0, width, height]]);

export async function keep(name: string, bytes: Uint8Array | string): Promise<string> {
  await mkdir(FOLDER, { recursive: true });
  await writeFile(`${FOLDER}/${name}`, bytes);
  return `${FOLDER}/${name}`;
}

/** The same JPEG, as a phone held sideways saves it: its pixels lying down, and a note (EXIF) to turn them clockwise. */
export async function heldSideways(path: string, name: string): Promise<string> {
  const note = Buffer.from('ffe100224578696600004d4d002a00000008000101120003000000010006000000000000', 'hex');
  const jpeg = await readFile(path);
  return keep(name, Buffer.concat([jpeg.subarray(0, 2), note, jpeg.subarray(2)]));
}

export async function select(screen: Screen, ...files: string[]): Promise<void> {
  await screen.getByLabel('Files for SELECT MEDIA', { exact: true }).setInputFiles(files);
}

export async function apply(screen: Screen): Promise<void> {
  await screen.getByRole('button', 'APPLY BRANDING').tap();
  await screen.getByText(/^STATUS: Completed/).waitFor({ timeout: 30_000 });
}

/** A template that hides nothing: see-through, with a white square in its top left corner. */
export async function importMarker({ screen, browser }: Pick<Fixtures, 'screen' | 'browser'>): Promise<void> {
  const marker = await paint(browser, 'Marker.png', 1200, 1000, [['white', 0, 0, 100, 100]]);
  await screen.getByLabel('Files for + IMPORT').setInputFiles([marker]);
  await screen.getByText(/Template 'Marker' saved and activated/).waitFor();
}

/** The colours at these places of a picture or a video the page shows, and its size. */
export async function look(browser: Browser, selector: string, ...places: readonly (readonly [number, number])[]): Promise<{ size: string; colours: number[][] }> {
  const seen = await browser.evaluate(`(async () => {
    const shown = document.querySelector(${JSON.stringify(selector)});
    if (shown instanceof HTMLImageElement) await shown.decode();
    else if (shown.readyState < 2) await new Promise((done) => shown.addEventListener('loadeddata', done, { once: true }));
    const width = shown.naturalWidth ?? shown.videoWidth, height = shown.naturalHeight ?? shown.videoHeight;
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(shown, 0, 0);
    return { size: width + ' x ' + height, colours: ${JSON.stringify(places)}.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3)) };
  })()`);
  return seen as unknown as { size: string; colours: number[][] };
}

/** The branded pictures, in order. */
export const result = (number: number) => `.cards > li:nth-child(${number}) .thumbnail img`;

/** Close enough for a colour that has been through a JPEG or a video. */
export const near = (colour: readonly number[] | undefined, wanted: readonly [number, number, number], by = 12) =>
  colour?.length === 3 && wanted.every((value, channel) => Math.abs(value - (colour[channel] ?? 999)) <= by);

/** The names in a ZIP, from the list at its end. */
export async function namesIn(zip: { readonly absolutePath: string }): Promise<string[]> {
  const bytes = await readFile(zip.absolutePath);
  const names: string[] = [];
  for (let at = bytes.indexOf('PK\x01\x02', 0, 'latin1'); at >= 0; at = bytes.indexOf('PK\x01\x02', at + 1, 'latin1')) {
    names.push(bytes.toString('utf8', at + 46, at + 46 + bytes.readUInt16LE(at + 28)));
  }
  return names;
}

/** Drags on the editor's photo, between places given as parts of the frame. */
export async function drag(browser: Browser, from: readonly [number, number], to: readonly [number, number]): Promise<void> {
  const box = (await browser.evaluate(`(() => { const { left, top, width, height } = document.querySelector('dialog canvas').getBoundingClientRect(); return { left, top, width, height }; })()`)) as { left: number; top: number; width: number; height: number };
  const at = ([x, y]: readonly [number, number]) => [box.left + x * box.width, box.top + y * box.height] as const;
  await browser.mouse.move(...at(from));
  await browser.mouse.down();
  for (let step = 1; step <= 5; step++) await browser.mouse.move(...at([from[0] + ((to[0] - from[0]) * step) / 5, from[1] + ((to[1] - from[1]) * step) / 5]));
  await browser.mouse.up();
}
