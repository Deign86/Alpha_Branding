// Where a photo lands in its frame, in the frame's pixels from its top left. The editor and the renderer share it, so
// what the editor shows is what is exported. The same rules as macos/Sources/ImageEngine.swift and the Windows app.

export const TARGET = { width: 1200, height: 1000, half: 600 } as const;
export const ZOOM = { min: 0.2, max: 4 } as const;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A pixelate mark. Its points and width are parts of the upright photo, so it stays put under any framing. */
export interface Stroke {
  readonly points: readonly Point[];
  readonly brush: number;
}

export type Rotation = 0 | 90 | 180 | 270;

export interface Crop {
  readonly panX: number;
  readonly panY: number;
  readonly zoom: number;
  readonly rotation: Rotation;
  readonly strokes: readonly Stroke[];
}

export const DEFAULT_CROP: Crop = { panX: 0, panY: 0, zoom: 1, rotation: 0, strokes: [] };

/** Framing only. The marks stay: they hide private details. */
export const resetFraming = (crop: Crop): Crop => ({ ...DEFAULT_CROP, strokes: crop.strokes });

const QUARTER_ON: Record<Rotation, Rotation> = { 0: 90, 90: 180, 180: 270, 270: 0 };
export const turn = (crop: Crop): Crop => ({ ...crop, rotation: QUARTER_ON[crop.rotation] });

export const clampZoom = (zoom: number) => Math.min(Math.max(zoom, ZOOM.min), ZOOM.max);
export const zoomText = (crop: Crop) => `${Math.round(crop.zoom * 100)}%`;

export function isDefaultFraming({ panX, panY, zoom, rotation }: Crop): boolean {
  return Math.abs(panX) < 0.001 && Math.abs(panY) < 0.001 && Math.abs(zoom - 1) < 0.001 && rotation === 0;
}

const sideways = (rotation: Rotation) => rotation === 90 || rotation === 270;
const unit = (value: number) => Math.min(Math.max(value, 0), 1);

export class Framing {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
  /** The photo's size in the frame, once turned. */
  readonly width: number;
  readonly height: number;
  private readonly rotation: Rotation;

  constructor(crop: Crop, private readonly source: { width: number; height: number }, frame: { width: number; height: number }) {
    this.rotation = crop.rotation;
    const size = turned(source, crop.rotation);
    this.scale = baseScale(size, frame) * crop.zoom;
    this.width = Math.max(1, size.width * this.scale);
    this.height = Math.max(1, size.height * this.scale);
    this.x = (frame.width - this.width) / 2 + crop.panX;
    this.y = (frame.height - this.height) / 2 + crop.panY;
  }

  toFrame(point: Point): Point {
    const { width, height } = this.source;
    const x = point.x * width;
    const y = point.y * height;
    const at = { 0: [x, y], 90: [height - y, x], 180: [width - x, height - y], 270: [y, width - x] } as const;
    const [turnedX, turnedY] = at[this.rotation];
    return { x: this.x + turnedX * this.scale, y: this.y + turnedY * this.scale };
  }

  toPhoto(point: Point): Point {
    const { width, height } = this.source;
    const x = (point.x - this.x) / this.scale;
    const y = (point.y - this.y) / this.scale;
    const at = { 0: [x, y], 90: [y, height - x], 180: [width - x, height - y], 270: [width - y, x] } as const;
    const [photoX, photoY] = at[this.rotation];
    return { x: unit(photoX / width), y: unit(photoY / height) };
  }

  /** How wide a mark is in the frame, and how wide a brush of the frame is on the photo. */
  strokeWidth = (stroke: Stroke) => stroke.brush * Math.min(this.source.width, this.source.height) * this.scale;
  brush = (frameWidth: number) => frameWidth / (Math.min(this.source.width, this.source.height) * this.scale);
}

export function turned(size: { width: number; height: number }, rotation: Rotation) {
  return sideways(rotation) ? { width: size.height, height: size.width } : size;
}

function baseScale(photo: { width: number; height: number }, frame: { width: number; height: number }): number {
  const fit = Math.min(frame.width / photo.width, frame.height / photo.height);
  const fill = Math.max(frame.width / photo.width, frame.height / photo.height);
  // A portrait shown alone in a landscape frame is fitted so nothing important is cut off.
  return photo.height > photo.width && frame.width > frame.height ? fit : fill;
}

/** The crop that shows all of the photo, or leaves none of the frame empty. */
export function fitted(crop: Crop, source: { width: number; height: number }, frame: { width: number; height: number }, how: 'fit' | 'fill'): Crop {
  const photo = turned(source, crop.rotation);
  const ratios = [frame.width / photo.width, frame.height / photo.height] as const;
  const wanted = how === 'fill' ? Math.max(...ratios) : Math.min(...ratios);
  return { ...crop, panX: 0, panY: 0, zoom: Math.min(Math.max(wanted / baseScale(photo, frame), ZOOM.min), 5) };
}
