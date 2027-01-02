import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { BEDROOM, KITCHEN, LIVING_ROOM, WIDE_VIDEO, apply, importMarker, open, select } from './support/studio.ts';
import type { Fixtures } from './support/studio.ts';

// The page itself: what it asks before work is lost, its templates, a phone, and a newer version of it.

test('branded items are never replaced without asking', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await select(screen, LIVING_ROOM);
  await apply(screen);

  await select(screen, KITCHEN);
  await expect(screen.getByRole('dialog', 'Start a new branding session?')).toBeVisible();
  await screen.getByRole('button', 'Cancel').tap();
  await expect(screen.getByText('STATUS: Canceled. Current session retained.')).toBeVisible();
  await expect(screen.getByText('BRANDED OUTPUT (1)')).toBeVisible();

  await select(screen, KITCHEN);
  const zip = await browser.waitForDownload(() => screen.getByRole('button', 'Export ZIP', { exact: true }).tap());
  expect(zip.suggestedFilename).toBe('AlphaPremier_Photo_Export.zip');
  await expect(screen.getByText('SELECTED MEDIA (1)')).toBeVisible();
  await expect(screen.getByRole('listitem', '03_Kitchen.jpg')).toBeVisible();

  // Nothing to lose once exported.
  await apply(screen);
  await browser.waitForDownload(() => screen.getByRole('button', 'EXPORT ZIP', { exact: true }).tap());
  await screen.getByRole('button', 'CLEAR SESSION').tap();
  await expect(screen.getByText('Drop property photos and videos here')).toBeVisible();
});

test('photos are added, taken out and cleared, and edits are asked about first', async ({ app, screen }) => {
  await open({ app, screen });
  await select(screen, LIVING_ROOM);
  await screen.getByLabel('Files for ADD MORE').setInputFiles([LIVING_ROOM, KITCHEN, BEDROOM]);
  await expect(screen.getByText('STATUS: Added 2 items to the selection.')).toBeVisible();
  await screen.getByRole('listitem', '04_Bedroom.jpg').getByRole('button', 'REMOVE FROM SELECTION').tap();
  await expect(screen.getByText('SELECTED MEDIA (2)')).toBeVisible();
  await screen.getByRole('listitem', '03_Kitchen.jpg').getByRole('button', 'SOLO').tap();
  await screen.getByRole('button', 'CLEAR ALL').tap();
  await screen.getByRole('button', 'Cancel').tap();
  await expect(screen.getByText('SELECTED MEDIA (2)')).toBeVisible();
  await screen.getByRole('button', 'CLEAR ALL').tap();
  await screen.getByRole('button', 'Remove All').tap();
  await expect(screen.getByText('No media selected')).toBeVisible();
});

test('an imported template is kept for the next time, until it is deleted', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await importMarker({ screen, browser });
  await browser.reload();
  await expect(screen.getByText('1200 × 1000 px')).toBeVisible();
  await screen.getByLabel('BRANDING TEMPLATE').selectOption('Alpha Premier Classic');
  await expect(screen.getByText('2938 × 2463 px', { exact: true })).toBeVisible();
  await expect(screen.getByRole('button', 'DELETE')).toBeHidden();
  await screen.getByLabel('BRANDING TEMPLATE').selectOption('Marker');
  await screen.getByRole('button', 'DELETE').tap();
  await screen.getByRole('dialog').getByRole('button', 'Delete').tap();
  await expect(screen.getByText("STATUS: Template 'Marker' deleted.")).toBeVisible();
  await browser.reload();
  await expect(screen.getByText('2938 × 2463 px', { exact: true })).toBeVisible();
});

/** What is wider than the screen, or too small for a finger, by its words. */
async function troubles(browser: Fixtures['browser']): Promise<unknown> {
  return browser.evaluate(`(() => {
    const top = document.querySelector('dialog[open]') ?? document;
    const wide = document.documentElement.scrollWidth > innerWidth || (top.scrollWidth ?? 0) > innerWidth ? ['it scrolls sideways'] : [];
    const small = [...top.querySelectorAll('button, select, input:not([type=file])')]
      .filter((el) => el.checkVisibility())
      .filter((el) => { const r = el.getBoundingClientRect(); return r.height < 43.5 || r.right > innerWidth + 0.5 || r.left < -0.5; })
      .map((el) => (el.getAttribute('aria-label') ?? el.textContent ?? el.id).trim());
    return [...wide, ...small];
  })()`);
}

test('a listing is branded on a small phone: nothing scrolls sideways and every control takes a finger', async ({ app, screen, browser }) => {
  await browser.setViewport({ width: 320, height: 640 });
  await open({ app, screen });
  expect(await troubles(browser), 'empty').toEqual([]);
  await select(screen, KITCHEN, BEDROOM, WIDE_VIDEO);
  await screen.getByText('0:01').waitFor();
  expect(await troubles(browser), 'selected').toEqual([]);
  await screen.getByRole('listitem', '03_Kitchen.jpg').getByRole('button', 'EDIT CROP').tap();
  expect(await troubles(browser), 'editor').toEqual([]);
  await screen.getByRole('button', 'CANCEL').tap();
  await apply(screen);
  expect(await troubles(browser), 'branded').toEqual([]);
  await screen.getByRole('button', 'Preview AlphaPremier_Photo_01.jpg').tap();
  expect(await troubles(browser), 'preview').toEqual([]);
});

test('no photo leaves the computer', async ({ app, screen, browser }) => {
  const sent: string[] = [];
  await browser.route(/^https?:/, (route) => {
    const { method, url } = route.request;
    if (method !== 'GET' || !url.startsWith(app.baseUrl ?? '')) sent.push(`${method} ${url}`);
    return route.continue();
  });
  await open({ app, screen });
  await select(screen, LIVING_ROOM, WIDE_VIDEO);
  await apply(screen);
  await browser.waitForDownload(() => screen.getByRole('button', 'EXPORT ZIP').tap());
  expect(sent).toEqual([]);
});

test('an open page is offered a newer version, and never made to take it', async ({ app, screen, browser }) => {
  const published = (await (await fetch(new URL('/version.json', app.baseUrl))).json()) as { build: string };
  let build = 'abc1234';
  await browser.route('**/version.json', (route) => route.fulfill({ json: { build } }));
  await open({ app, screen });
  const notice = screen.getByText('A new version of Branding Studio is ready.');
  await expect(notice).toBeVisible({ timeout: 10_000 });
  await screen.getByRole('button', 'Later').tap();
  await expect(notice).toBeHidden();

  await browser.reload();
  await expect(notice).toBeVisible({ timeout: 10_000 });
  build = published.build;
  await browser.evaluate("void (document.documentElement.dataset.before = 'yes')");
  await screen.getByRole('button', 'Update and restart').tap();
  await expect.poll(() => browser.evaluate("document.documentElement.dataset.before ?? 'opened again'")).toBe('opened again');
});

test('the page is asked for afresh each time, and its named files are kept', async ({ app }) => {
  const page = await fetch(app.baseUrl);
  const file = /\/assets\/[^"]+\.js/.exec(await page.text())?.[0] ?? '';
  expect(page.headers.get('cache-control')).toBe('no-cache');
  expect((await fetch(new URL(file, app.baseUrl))).headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
});
