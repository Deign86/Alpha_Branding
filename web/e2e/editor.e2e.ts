import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { BEDROOM, KITCHEN, LIVING_ROOM, apply, drag, importMarker, look, near, open, paint, result, select, solid } from './support/studio.ts';

// The crop editor: moving, zooming, turning and pixelating.

const EMPTY = [18, 18, 18] as const;

test('a photo is moved, zoomed and turned, and the export is what the editor showed', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await importMarker({ screen, browser });
  await select(screen, await paint(browser, 'two-tone.jpg', 800, 400, [['#f00', 0, 0, 400, 400], ['#0f0', 400, 0, 400, 400]]));
  await screen.getByRole('button', 'EDIT CROP').tap();

  // Turned clockwise: its left edge is at the top.
  await screen.getByRole('button', 'ROTATE 90°').tap();
  await screen.getByLabel(/^The photo in its frame/).press('ArrowRight');
  await screen.getByLabel(/^The photo in its frame/).press('Shift+ArrowDown');
  await expect(screen.getByText('X: 10 px Y: 50 px')).toBeVisible();
  await drag(browser, [0.5, 0.5], [0.6, 0.5]);
  await expect(screen.getByText('X: 130 px Y: 50 px')).toBeVisible();
  await screen.getByRole('button', 'Zoom in').tap();
  await expect(screen.getByText('110%')).toBeVisible();
  await screen.getByRole('button', 'FIT TO FRAME').tap();
  await expect(screen.getByText('X: 0 px Y: 0 px')).toBeVisible();
  await screen.getByRole('button', 'SAVE CHANGES').tap();
  await expect(screen.getByText(/^CROPPED/)).toBeVisible();

  await apply(screen);
  const { colours } = await look(browser, result(1), [600, 250], [600, 750], [150, 500]);
  expect(near(colours[0], [255, 0, 0]) && near(colours[1], [0, 255, 0]) && near(colours[2], EMPTY), JSON.stringify(colours)).toBe(true);
  await expect(screen.getByText('CUSTOM CROP')).toBeVisible();
});

test('what is under a mark is pixelated in the export, and nothing beside it', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await importMarker({ screen, browser });
  const stripes = Array.from({ length: 300 }, (_, index) => ['#000', index * 4, 0, 2, 1000] as const);
  await select(screen, await paint(browser, 'stripes.png', 1200, 1000, [['#fff', 0, 0, 1200, 1000], ...stripes]));
  await screen.getByRole('button', 'EDIT CROP').tap();
  await screen.getByRole('button', 'PIXELATE').tap();
  await screen.getByLabel('SIZE').fill('100');
  await drag(browser, [0.4, 0.5], [0.6, 0.5]);

  // Undone, done again, cleared, and the clearing undone.
  await screen.getByRole('button', 'UNDO MARK').tap();
  await expect(screen.getByRole('button', 'CLEAR MARKS')).toBeDisabled();
  await drag(browser, [0.4, 0.5], [0.6, 0.5]);
  await screen.getByRole('button', 'CLEAR MARKS').tap();
  await expect(screen.getByRole('button', 'CLEAR MARKS')).toBeDisabled();
  await browser.keyboard.press('Control+z');
  await expect(screen.getByRole('button', 'CLEAR MARKS')).toBeEnabled();
  await screen.getByRole('button', 'SAVE CHANGES').tap();
  await expect(screen.getByText('PIXELATED', { exact: true })).toBeVisible();

  await apply(screen);
  const { colours } = await look(browser, result(1), [603, 503], [640, 530], [600, 380], [602, 380], [350, 500]);
  const [under, sameSquare, dark, light] = colours;
  expect(near(under, [128, 128, 128]) && near(sameSquare, [128, 128, 128]), `grey under the mark: ${JSON.stringify(colours)}`).toBe(true);
  expect(Math.abs((dark?.[0] ?? 0) - (light?.[0] ?? 0)), `stripes above it: ${JSON.stringify(colours)}`).toBeGreaterThan(150);
});

test('each side of a pair is framed by itself, also after branding', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await importMarker({ screen, browser });
  await select(screen, await solid(browser, 'red.jpg', '#f00', 600, 1000), await solid(browser, 'green.jpg', '#0f0', 600, 1000));
  await apply(screen);
  await screen.getByRole('button', 'EDIT CROP').tap();
  await expect(screen.getByText('600 × 1000 px')).toBeVisible();
  await screen.getByRole('button', 'RIGHT PHOTO').tap();
  for (let times = 0; times < 4; times++) await screen.getByLabel(/^The photo in its frame/).press('Shift+ArrowRight');
  await expect(screen.getByText('X: 200 px Y: 0 px')).toBeVisible();
  await screen.getByRole('button', 'SAVE CHANGES').tap();
  await expect(screen.getByText('STATUS: Updated crop for AlphaPremier_Photo_01.jpg.')).toBeVisible();
  const { colours } = await look(browser, result(1), [590, 500], [700, 500], [900, 500]);
  expect(near(colours[0], [255, 0, 0]) && near(colours[1], EMPTY) && near(colours[2], [0, 255, 0]), JSON.stringify(colours)).toBe(true);

  await screen.getByRole('button', 'RESET', { exact: true }).tap();
  await expect(screen.getByText('CUSTOM CROP')).toBeHidden();
  const after = await look(browser, result(1), [700, 500]);
  expect(near(after.colours[0], [0, 255, 0]), JSON.stringify(after)).toBe(true);
});

test('Esc leaves pixelating, then the editor, and keeps nothing', async ({ app, screen, browser }) => {
  await open({ app, screen });
  await select(screen, LIVING_ROOM, KITCHEN, BEDROOM);
  await screen.getByRole('listitem', '02_Living_Room.jpg').getByRole('button', 'EDIT CROP').tap();
  await screen.getByRole('button', 'Zoom in').tap();
  await screen.getByRole('button', 'PIXELATE').tap();
  await browser.keyboard.press('Escape');
  await expect(screen.getByRole('button', 'PAN')).toHaveAttribute('aria-pressed', 'true');
  await browser.keyboard.press('Escape');
  await expect(screen.getByRole('dialog')).toBeHidden();
  await expect(screen.getByText(/^CROPPED/)).toBeHidden();
});
