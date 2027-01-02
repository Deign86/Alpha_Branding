import { Framing, TARGET } from './framing.ts';
import type { Crop, Stroke } from './framing.ts';
import { decode } from './photo.ts';
import type { Plan, Shot } from './planner.ts';

// The branded picture: 1200 x 1000, the photo or photos under the template. macos/Sources/ImageEngine.swift, on a canvas.

const EMPTY = 'rgb(18, 18, 18)';
const QUALITY = 0.9;

export type Picture = ImageBitmap | HTMLCanvasElement;

export function canvasOf(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: contextOf(canvas) };
}

export function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  // Marks read the pixels back.
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser has no room left for another picture. Close other tabs and try again.');
  context.imageSmoothingQuality = 'high';
  return context;
}

/** The template scaled to cover the whole picture, centred. */
export function renderOverlay(template: Picture): HTMLCanvasElement {
  const { canvas, context } = canvasOf(TARGET.width, TARGET.height);
  const scale = Math.max(TARGET.width / template.width, TARGET.height / template.height);
  const width = template.width * scale;
  const height = template.height * scale;
  context.drawImage(template, (TARGET.width - width) / 2, (TARGET.height - height) / 2, width, height);
  return canvas;
}

/** Draws the photo, framed and with its marks, over the whole of `context`. */
export function drawPhoto(context: CanvasRenderingContext2D, photo: Picture, crop: Crop): void {
  const { canvas } = context;
  const framing = new Framing(crop, photo, canvas);
  context.fillStyle = EMPTY;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.save();
  context.translate(framing.x + framing.width / 2, framing.y + framing.height / 2);
  context.rotate((crop.rotation * Math.PI) / 180);
  const width = photo.width * framing.scale;
  const height = photo.height * framing.scale;
  context.drawImage(photo, -width / 2, -height / 2, width, height);
  context.restore();
  for (const stroke of crop.strokes) pixelate(context, stroke, framing);
}

/**
 * Replaces what is under a mark with squares of its own average colour. The squares grow with the brush, so a mark that
 * covers a line of text leaves at most two of them to a letter's height, and sit on a grid from the frame's top left.
 */
function pixelate(context: CanvasRenderingContext2D, stroke: Stroke, framing: Framing): void {
  const { canvas } = context;
  const points = stroke.points.map((point) => framing.toFrame(point));
  const [first] = points;
  if (!first) return;
  const diameter = framing.strokeWidth(stroke);
  const block = Math.max(4, Math.round(diameter / 2));
  const reach = diameter / 2;
  const down = (values: number[]) => Math.max(0, Math.floor((Math.min(...values) - reach) / block) * block);
  const up = (values: number[], limit: number) => Math.min(limit, Math.ceil((Math.max(...values) + reach) / block) * block);
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const left = down(xs);
  const top = down(ys);
  const width = up(xs, canvas.width) - left;
  const height = up(ys, canvas.height) - top;
  if (width <= 0 || height <= 0) return;

  const cells = averageCells(context.getImageData(left, top, width, height), Math.ceil(width / block), Math.ceil(height / block));
  // The mark's shape, filled with the squares, then laid over the photo.
  const { canvas: mark, context: marking } = canvasOf(width, height);
  marking.lineCap = 'round';
  marking.lineJoin = 'round';
  marking.lineWidth = diameter;
  marking.beginPath();
  marking.moveTo(first.x - left, first.y - top);
  for (const point of points) marking.lineTo(point.x - left, point.y - top);
  marking.stroke();
  marking.globalCompositeOperation = 'source-in';
  marking.imageSmoothingEnabled = false;
  marking.drawImage(cells, 0, 0, width, height);
  context.drawImage(mark, left, top);
}

/** One pixel for each square, the mean of those it covers. */
function averageCells({ data, width, height }: ImageData, columns: number, rows: number): HTMLCanvasElement {
  const { canvas, context } = canvasOf(columns, rows);
  const cells = context.createImageData(columns, rows);
  const edge = (index: number, size: number, count: number) => Math.floor((index * size) / count);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let y = edge(row, height, rows); y < edge(row + 1, height, rows); y++) {
        for (let x = edge(column, width, columns); x < edge(column + 1, width, columns); x++) {
          const at = (y * width + x) * 4;
          red += data[at] ?? 0;
          green += data[at + 1] ?? 0;
          blue += data[at + 2] ?? 0;
          count++;
        }
      }
      cells.data.set([Math.round(red / count), Math.round(green / count), Math.round(blue / count), 255], (row * columns + column) * 4);
    }
  }
  context.putImageData(cells, 0, 0);
  return canvas;
}

export type PhotoPlan = Exclude<Plan, { type: 'video' }>;

/** The branded picture as a JPEG. */
export async function brandPhoto(plan: PhotoPlan, overlay: HTMLCanvasElement): Promise<Blob> {
  const { canvas, context } = canvasOf(TARGET.width, TARGET.height);
  if (plan.type === 'pair') {
    const left = await framed(plan.left, TARGET.half);
    const twice = plan.left.media === plan.right.media && plan.left.crop === plan.right.crop;
    context.drawImage(left, 0, 0);
    context.drawImage(twice ? left : await framed(plan.right, TARGET.half), TARGET.half, 0);
  } else {
    context.drawImage(await framed(plan.left, TARGET.width), 0, 0);
  }
  context.drawImage(overlay, 0, 0);
  return toBlob(canvas);
}

async function framed({ media, crop }: Shot, width: number): Promise<HTMLCanvasElement> {
  const photo = await decode(media.file);
  const { canvas, context } = canvasOf(width, TARGET.height);
  drawPhoto(context, photo, crop);
  photo.close();
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((done, fail) => {
    canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('The picture could not be saved as a JPEG.'))), 'image/jpeg', QUALITY);
  });
}

/** A small copy of a photo for its card. */
export async function thumbnail(photo: Picture, longest = 540): Promise<Blob> {
  const scale = Math.min(1, longest / Math.max(photo.width, photo.height));
  const { canvas, context } = canvasOf(Math.max(1, Math.round(photo.width * scale)), Math.max(1, Math.round(photo.height * scale)));
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  return toBlob(canvas);
}

