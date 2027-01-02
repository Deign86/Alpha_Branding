import { describe, expect, test } from 'vitest';
import { DEFAULT_CROP, Framing, fitted, resetFraming, turn } from '../src/engine/framing.ts';
import type { Crop, Rotation } from '../src/engine/framing.ts';
import { fileName, sanitize, zipName } from '../src/engine/names.ts';
import { planBatch, describe as say } from '../src/engine/planner.ts';
import type { Plannable } from '../src/engine/planner.ts';
import { aspectRatio } from '../src/engine/templates.ts';

// The same results as the desktop apps: macos/Tests/EngineCheck.swift and tests/Alpha.Branding.Tests.

describe('file names', () => {
  test.each([
    ['', 0, 10, 'image', 'AlphaPremier_Photo_01.jpg'],
    ['Sunset: Villa/7', 4, 10, 'image', 'Sunset Villa7_05.jpg'],
    ['Lot', 0, 120, 'video', 'Lot_001.mp4'],
    ['CON', 0, 2, 'image', 'AlphaPremier_Photo_01.jpg'],
    ['con.txt', 0, 2, 'image', 'AlphaPremier_Photo_01.jpg'],
    ['...', 0, 2, 'image', 'AlphaPremier_Photo_01.jpg'],
    ['  .Lot 5. ', 0, 2, 'image', 'Lot 5_01.jpg'],
  ] as const)('%j, %i of %i', (prefix, index, total, kind, wanted) => {
    expect(fileName(prefix, index, total, kind)).toBe(wanted);
  });

  test('a name is never too long, and the ZIP is named for its folder', () => {
    expect(fileName('a'.repeat(300), 0, 2)).toHaveLength(120);
    expect(sanitize('a'.repeat(300))).toHaveLength(120);
    expect(zipName('Lot 5')).toBe('Lot 5_Export.zip');
  });
});

describe('which photos share a frame', () => {
  const photo = (name: string, portrait: boolean, more: Partial<Plannable> = {}): Plannable =>
    ({ id: name, file: new File([], name), kind: 'image', crop: DEFAULT_CROP, solo: false, portrait, ...more });
  const plan = (items: Plannable[], mode: 'combine' | 'separate' = 'combine') => planBatch(items, mode).map(say);
  const wide = photo('wide', false);
  const a = photo('a', true);
  const b = photo('b', true);

  test('portraits are paired, a landscape is alone', () => expect(plan([wide, a, b])).toEqual(['wide', 'Pair: a + b']));
  test('an odd portrait goes with the last landscape, on its left', () => {
    expect(plan([wide, a])).toEqual(['Pair: a + wide']);
    expect(plan([wide, a, photo('last', false)])).toEqual(['wide', 'Pair: a + last']);
  });
  test('a portrait with nobody is beside itself', () => expect(plan([a])).toEqual(['Side-by-side: a']));
  test('kept separate', () => expect(plan([wide, a], 'separate')).toEqual(['Solo: wide', 'Solo: a']));
  test('a pair somebody made comes first, whatever its shapes', () => {
    expect(plan([{ ...wide, partner: 'b' }, a, { ...b, partner: 'wide' }])).toEqual(['Pair: wide + b', 'Side-by-side: a']);
  });
  test('half a pair is no pair', () => expect(plan([{ ...wide, partner: 'b' }, a, b])).toEqual(['wide', 'Pair: a + b']));
  test('a solo photo is left out of the pairing, and a video is by itself', () => {
    expect(plan([{ ...a, solo: true }, b, photo('tour', false, { kind: 'video' })])).toEqual(['Solo: a', 'Side-by-side: b', 'Video: tour']);
  });
});

describe('framing', () => {
  const frame = { width: 1200, height: 1000 };
  const photo = { width: 4000, height: 3000 };

  test('a landscape fills the frame, a portrait alone fits in it, and half a frame is always filled', () => {
    expect(new Framing(DEFAULT_CROP, photo, frame)).toMatchObject({ width: 4000 / 3, height: 1000, y: 0 });
    expect(new Framing(DEFAULT_CROP, { width: 3000, height: 4000 }, frame)).toMatchObject({ width: 750, height: 1000, x: 225 });
    expect(new Framing(DEFAULT_CROP, { width: 3000, height: 4000 }, { width: 600, height: 1000 })).toMatchObject({ width: 750, height: 1000 });
  });

  test.each([0, 90, 180, 270] as Rotation[])('a mark stays on its place in the photo, turned by %i', (rotation) => {
    const crop: Crop = { panX: 37, panY: -12, zoom: 1.7, rotation, strokes: [] };
    const framing = new Framing(crop, photo, frame);
    for (const point of [{ x: 0.1, y: 0.2 }, { x: 0.9, y: 0.45 }]) {
      const back = framing.toPhoto(framing.toFrame(point));
      expect(back.x).toBeCloseTo(point.x, 9);
      expect(back.y).toBeCloseTo(point.y, 9);
    }
    expect(framing.strokeWidth({ points: [], brush: framing.brush(40) })).toBeCloseTo(40, 9);
  });

  test('fit shows all of it, fill leaves nothing empty, and a reset keeps the marks', () => {
    expect(new Framing(fitted(DEFAULT_CROP, photo, frame, 'fit'), photo, frame)).toMatchObject({ width: 1200, height: 900 });
    const turned = fitted(turn(DEFAULT_CROP), photo, frame, 'fill');
    expect(new Framing(turned, photo, frame)).toMatchObject({ width: 1200, height: 1600 });
    const strokes = [{ points: [{ x: 0.5, y: 0.5 }], brush: 0.1 }];
    expect(resetFraming({ ...turned, strokes })).toEqual({ ...DEFAULT_CROP, strokes });
  });
});

test('a template says its shape', () => {
  expect(aspectRatio({ id: '', name: '', width: 2938, height: 2463 })).toBe('6:5 (1.20:1) • Official Ratio');
  expect(aspectRatio({ id: '', name: '', width: 1920, height: 1080 })).toBe('16:9 • Widescreen');
  expect(aspectRatio({ id: '', name: '', width: 1000, height: 700 })).toBe('1.43:1 • Preserved Ratio');
});
