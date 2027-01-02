import { readFile } from 'node:fs/promises';
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { BEDROOM, HEIC, KITCHEN, LIVING_ROOM, SIDEWAYS_VIDEO, WIDE_VIDEO, apply, heldSideways, importMarker, keep, look, namesIn, near, open, result, select, solid } from './support/studio.ts';

// From photos and videos to branded files. The colours checked are those of macos/Tests/EngineCheck.swift.

const RED = [255, 0, 0] as const;
const GREEN = [0, 255, 0] as const;
const BLUE = [0, 0, 255] as const;
const WHITE = [255, 255, 255] as const;
const BLACK = [0, 0, 0] as const;
const EMPTY = [18, 18, 18] as const;

test('a listing is branded and saved as a ZIP, under the company template', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await select(screen, LIVING_ROOM, KITCHEN, BEDROOM);
  await expect(screen.getByText('3 photo(s) selected', { exact: true })).toBeVisible();
  await screen.getByLabel('FILENAME PREFIX').fill('Lot 5: Makati');
  await expect(screen.getByText('Lot 5 Makati_01.jpg')).toBeVisible();

  await apply(screen);

  await expect(screen.getByText('BRANDED OUTPUT (2)')).toBeVisible();
  await expect(screen.getByText('STATUS: Completed 2 image(s).')).toBeVisible();
  expect((await look(browser, result(1))).size).toBe('1200 x 1000');
  const zip = await browser.waitForDownload(() => screen.getByRole('button', 'EXPORT ZIP').tap());
  expect(zip.suggestedFilename).toBe('Lot 5 Makati_Export.zip');
  expect(await namesIn(zip)).toEqual(['Lot 5 Makati/Lot 5 Makati_01.jpg', 'Lot 5 Makati/Lot 5 Makati_02.jpg']);
  await expect(screen.getByText('STATUS: ZIP export complete: Lot 5 Makati_Export.zip.')).toBeVisible();
});

test('portraits share a frame, a landscape fills one, and a photo taken sideways stands up', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await importMarker({ screen, browser });
  const red = await solid(browser, 'red.jpg', '#f00', 600, 800);
  const sideways = await heldSideways(await solid(browser, 'lying.jpg', '#0f0', 800, 600), 'sideways.jpg');
  const blue = await solid(browser, 'blue.jpg', '#00f', 800, 600);
  await select(screen, red, sideways, blue);
  await apply(screen);

  const pair = await look(browser, result(1), [300, 500], [900, 500], [50, 50]);
  expect(near(pair.colours[0], RED) && near(pair.colours[1], GREEN) && near(pair.colours[2], WHITE), JSON.stringify(pair)).toBe(true);
  const landscape = await look(browser, result(2), [1190, 990], [5, 500]);
  expect(landscape.colours.every((colour) => near(colour, BLUE)), JSON.stringify(landscape)).toBe(true);

  // By itself a portrait is shown whole, in the middle.
  await screen.getByRole('button', 'CLEAR SESSION').tap();
  await screen.getByRole('button', 'Discard').tap();
  await select(screen, sideways);
  await screen.getByRole('button', 'KEEP SEPARATE').tap();
  await apply(screen);
  const alone = await look(browser, result(1), [600, 500], [150, 500]);
  expect(near(alone.colours[0], GREEN) && near(alone.colours[1], EMPTY), JSON.stringify(alone)).toBe(true);
});

test('which photos go together is for the person to say', async ({ app, screen }) => {
  await open({ app, screen });
  await select(screen, LIVING_ROOM, KITCHEN, BEDROOM);
  await screen.getByLabel('Pair 02_Living_Room.jpg with').selectOption('04_Bedroom.jpg');
  await expect(screen.getByText('PAIRED: 04_Bedroom.jpg')).toBeVisible();
  await expect(screen.getByText('PAIRED: 02_Living_Room.jpg')).toBeVisible();
  await apply(screen);
  await expect(screen.getByText('BRANDED OUTPUT (2)')).toBeVisible();

  await screen.getByRole('button', 'CLEAR SESSION').tap();
  await screen.getByRole('button', 'Discard').tap();
  await select(screen, KITCHEN, BEDROOM);
  await screen.getByRole('listitem', '03_Kitchen.jpg').getByRole('button', 'SOLO').tap();
  await expect(screen.getByLabel('Pair 03_Kitchen.jpg with')).toBeDisabled();
  await apply(screen);
  await expect(screen.getByText('BRANDED OUTPUT (2)')).toBeVisible();
});

test('a video is branded, upright and on black, and keeps its sound', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await importMarker({ screen, browser });
  await select(screen, WIDE_VIDEO, SIDEWAYS_VIDEO);
  await expect(screen.getByText('0:01').first()).toBeVisible();
  await apply(screen);
  await expect(screen.getByText('STATUS: Completed 2 item(s).')).toBeVisible();

  // The cards' pictures are taken from the branded files, at 540 x 450.
  const wide = await look(browser, result(1), [270, 225], [270, 45], [22, 22]);
  expect(near(wide.colours[0], BLUE, 30) && near(wide.colours[1], BLACK, 30) && near(wide.colours[2], WHITE, 30), JSON.stringify(wide)).toBe(true);
  const sideways = await look(browser, result(2), [270, 225], [67, 225]);
  expect(near(sideways.colours[0], RED, 30) && near(sideways.colours[1], BLACK, 30), JSON.stringify(sideways)).toBe(true);

  await screen.getByRole('button', 'Preview AlphaPremier_Photo_01.mp4').tap();
  expect((await look(browser, 'dialog video')).size).toBe('1200 x 1000');
  const saved = await browser.waitForDownload(() => screen.getByRole('dialog').getByRole('button', 'SAVE').tap());
  expect(saved.suggestedFilename).toBe('AlphaPremier_Photo_01.mp4');
  const bytes = await readFile(saved.absolutePath);
  expect(bytes.toString('latin1', 4, 8)).toBe('ftyp');
  expect(bytes.includes('soun'), 'a sound track').toBe(true);

  await browser.keyboard.press('ArrowRight');
  await expect(screen.getByText('2 of 2')).toBeVisible();
  await expect(screen.getByRole('button', 'NEXT ›')).toBeDisabled();
});

test("an iPhone's HEIC photo is opened, and a file that is no photo is left out and named", async ({ app, screen }) => {
  await open({ app, screen });
  await select(screen, HEIC, await keep('broken.jpg', 'not a photo'), await keep('notes.txt', 'not for here'));
  await expect(screen.getByText('2 photo(s) selected', { exact: true })).toBeVisible();
  await expect(screen.getByText("Can't open this file")).toBeVisible();
  await apply(screen);
  await expect(screen.getByText(/Completed 1 image\(s\); skipped 1: broken\.jpg \(Can't read broken\.jpg\.\)/)).toBeVisible();
});

test('each file is saved in the folder that is chosen', async ({ app, screen, browser }) => {
  await open({ app, screen });
  // The browser's own folder window can't be worked by a test: this one answers with a folder of the page's.
  await browser.evaluate("void (window.showDirectoryPicker = () => navigator.storage.getDirectory())");
  await select(screen, KITCHEN, BEDROOM, LIVING_ROOM);
  await apply(screen);
  await screen.getByRole('button', 'EXPORT FILES').tap();
  await expect(screen.getByText(/Export complete: 2 file\(s\) saved/)).toBeVisible();
  const kept = await browser.evaluate('(async () => { const names = []; for await (const [name, file] of await navigator.storage.getDirectory()) names.push(name + ((await file.getFile()).size > 10000 ? "" : " is empty")); return names.sort(); })()');
  expect(kept).toEqual(['AlphaPremier_Photo_01.jpg', 'AlphaPremier_Photo_02.jpg']);
});

test('without a folder window each file is a download', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await browser.evaluate('void (window.showDirectoryPicker = undefined)');
  await select(screen, KITCHEN, BEDROOM, LIVING_ROOM);
  await apply(screen);
  const files = await browser.waitForDownloads(() => screen.getByRole('button', 'EXPORT FILES').tap(), { count: 2 });
  expect(files.map((file) => file.suggestedFilename).sort()).toEqual(['AlphaPremier_Photo_01.jpg', 'AlphaPremier_Photo_02.jpg']);
});
