import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Badge, Button, Dialog, useKeys } from './controls.tsx';
import { Framing, TARGET, ZOOM, clampZoom, fitted, isDefaultFraming, resetFraming, turn, zoomText } from './engine/framing.ts';
import type { Crop, Point, Stroke } from './engine/framing.ts';
import { decode } from './engine/photo.ts';
import type { Shot } from './engine/planner.ts';
import { canvasOf, contextOf, drawPhoto } from './engine/render.ts';
import type { Picture } from './engine/render.ts';

export interface CropRequest {
  readonly title: string;
  readonly left: Shot;
  readonly right?: Shot;
  readonly overlay: () => Promise<HTMLCanvasElement>;
  readonly onSave: (left: Crop, right?: Crop) => void;
}

type Side = 'left' | 'right';

/** What is being dragged: the photo, a mark, or two fingers apart. */
type Gesture =
  | { readonly type: 'pan'; readonly from: Point; readonly crop: Crop }
  | { readonly type: 'mark'; readonly stroke: Stroke }
  | { readonly type: 'pinch'; readonly apart: number; readonly zoom: number };

const BRUSH = { min: 10, max: 120, start: 40 };
/** A smaller copy keeps dragging smooth. A framing means the same at any size. */
const EDITED_AT = 2400;

export function CropEditor({ request, onClose }: { request: CropRequest; onClose: () => void }) {
  const [side, setSide] = useState<Side>('left');
  const [crops, setCrops] = useState({ left: request.left.crop, right: request.right?.crop ?? request.left.crop });
  const [photos, setPhotos] = useState<Partial<Record<Side, Picture>>>({});
  const [overlay, setOverlay] = useState<HTMLCanvasElement>();
  const [problem, setProblem] = useState('');
  const [marking, setMarking] = useState(false);
  const [brush, setBrush] = useState(BRUSH.start);
  const [mark, setMark] = useState<Stroke>();
  const [cleared, setCleared] = useState<{ side: Side; strokes: readonly Stroke[] }>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture>(undefined);

  const crop = crops[side];
  const photo = photos[side];
  const width = request.right ? TARGET.half : TARGET.width;
  const frame = { width, height: TARGET.height };
  const change = (next: (crop: Crop) => Crop) => setCrops((now) => ({ ...now, [side]: next(now[side]) }));
  const zoomBy = (step: number) => change((now) => ({ ...now, zoom: clampZoom(now.zoom + step) }));

  useEffect(() => {
    let open = true;
    const load = async () => {
      const left = await smaller(request.left);
      const right = request.right && (request.right.media === request.left.media ? left : await smaller(request.right));
      const template = await request.overlay();
      if (!open) return;
      setPhotos({ left, right });
      setOverlay(template);
    };
    load().catch((error: unknown) => open && setProblem(error instanceof Error ? error.message : String(error)));
    return () => {
      open = false;
    };
  }, [request]);

  useEffect(() => {
    if (!canvas.current || !photo) return undefined;
    const context = contextOf(canvas.current);
    const drawing = requestAnimationFrame(() => {
      drawPhoto(context, photo, mark ? { ...crop, strokes: [...crop.strokes, mark] } : crop);
      context.strokeStyle = 'rgb(255 255 255 / 0.12)';
      context.lineWidth = 2;
      for (const third of [1 / 3, 2 / 3]) {
        context.strokeRect(-2, TARGET.height * third, width + 4, TARGET.height);
        context.strokeRect(width * third, -2, width, TARGET.height + 4);
      }
      // One side of a pair shows its half of the frame, as it lands in the export.
      if (overlay) context.drawImage(overlay, side === 'right' ? -TARGET.half : 0, 0);
    });
    return () => cancelAnimationFrame(drawing);
  }, [photo, overlay, crop, mark, side, width]);

  // React listens for the wheel without being able to stop the page's own scrolling.
  useEffect(() => {
    const element = canvas.current;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const pixels = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL && Math.abs(event.deltaY) < 50;
      const step = pixels ? -event.deltaY * 0.005 : -Math.sign(event.deltaY) * 0.08;
      setCrops((now) => ({ ...now, [side]: { ...now[side], zoom: clampZoom(now[side].zoom + step) } }));
    };
    element?.addEventListener('wheel', wheel, { passive: false });
    return () => element?.removeEventListener('wheel', wheel);
  }, [side]);

  const pointOf = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * TARGET.height };
  };
  const apart = () => {
    const [one, other] = [...pointers.current.values()];
    return one && other ? Math.max(1, Math.hypot(one.x - other.x, one.y - other.y)) : 1;
  };

  const down = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!photo || event.button !== 0) return;
    const at = pointOf(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, at);
    if (pointers.current.size === 2) {
      // The first finger of a pinch is not a mark.
      setMark(undefined);
      gesture.current = { type: 'pinch', apart: apart(), zoom: crop.zoom };
    } else if (marking) {
      const framing = new Framing(crop, photo, frame);
      const stroke = { points: [framing.toPhoto(at)], brush: framing.brush(brush) };
      gesture.current = { type: 'mark', stroke };
      setMark(stroke);
    } else {
      gesture.current = { type: 'pan', from: at, crop };
    }
  };

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!photo || !pointers.current.has(event.pointerId)) return;
    const at = pointOf(event);
    pointers.current.set(event.pointerId, at);
    const now = gesture.current;
    if (now?.type === 'pan') {
      change((each) => ({ ...each, panX: now.crop.panX + at.x - now.from.x, panY: now.crop.panY + at.y - now.from.y }));
    } else if (now?.type === 'pinch') {
      change((each) => ({ ...each, zoom: clampZoom((now.zoom * apart()) / now.apart) }));
    } else if (now?.type === 'mark') {
      const stroke = { ...now.stroke, points: [...now.stroke.points, new Framing(crop, photo, frame).toPhoto(at)] };
      gesture.current = { type: 'mark', stroke };
      setMark(stroke);
    }
  };

  const up = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!pointers.current.delete(event.pointerId)) return;
    const done = gesture.current;
    if (done?.type === 'mark') {
      change((now) => ({ ...now, strokes: [...now.strokes, done.stroke] }));
      setCleared(undefined);
    }
    setMark(undefined);
    gesture.current = undefined;
  };

  const canUndo = crop.strokes.length > 0 || cleared?.side === side;
  const undo = () => {
    if (crop.strokes.length) {
      change((now) => ({ ...now, strokes: now.strokes.slice(0, -1) }));
    } else if (cleared?.side === side) {
      change((now) => ({ ...now, strokes: cleared.strokes }));
      setCleared(undefined);
    }
  };
  const clearMarks = () => {
    setCleared({ side, strokes: crop.strokes });
    change((now) => ({ ...now, strokes: [] }));
  };
  const save = () => {
    request.onSave(crops.left, request.right && crops.right);
    onClose();
  };

  useKeys((event) => {
    const { key, target } = event;
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'z') {
      event.preventDefault();
      undo();
      return;
    }
    // A slider moves by the arrows, and a button is pressed by Enter.
    if (key === 'Enter' && photo && !(target instanceof HTMLButtonElement)) save();
    if (target instanceof HTMLInputElement) return;
    const step = event.shiftKey ? 50 : 10;
    const moves: Partial<Record<string, readonly [number, number]>> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const by = moves[key];
    if (!by) return;
    event.preventDefault();
    change((now) => ({ ...now, panX: now.panX + by[0], panY: now.panY + by[1] }));
  });

  const fit = (how: 'fit' | 'fill') => photo && change((now) => fitted(now, photo, frame, how));

  return (
    <Dialog name="Crop and alignment editor" className="editor" onCancel={() => (marking ? setMarking(false) : onClose())}>
      <div className="fill">
        <div className="panel row">
          <div className="title">
            <h2><span className="gold">CROP &amp; ALIGNMENT EDITOR</span> {request.title}</h2>
            <p className="note">Drag the photo to position. Scroll or pinch to zoom. The frame overlay shows the final output.</p>
          </div>
          <span className="push" />
          {request.right && (
            <>
              <Button pressed={side === 'left'} title={request.left.media.file.name} onClick={() => setSide('left')}>LEFT PHOTO</Button>
              <Button pressed={side === 'right'} title={request.right.media.file.name} onClick={() => setSide('right')}>RIGHT PHOTO</Button>
            </>
          )}
          <Badge>{width} × {TARGET.height} px</Badge>
        </div>
        <div className="panel stage">
          <canvas
            ref={canvas} width={width} height={TARGET.height} className={marking ? 'marking' : ''} tabIndex={0} role="application"
            aria-label="The photo in its frame. Arrow keys move it." onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          />
          {!photo && <p className="loading" role="status">{problem || 'Opening the photo…'}</p>}
        </div>
        <div className="panel row tight tools">
          <span className="label" aria-hidden="true">ZOOM:</span>
          <Button label="Zoom out" onClick={() => zoomBy(-0.1)}>–</Button>
          <input type="range" aria-label="Zoom" min={ZOOM.min} max={ZOOM.max} step={0.01} value={crop.zoom} onChange={({ target }) => change((now) => ({ ...now, zoom: target.valueAsNumber }))} />
          <Button label="Zoom in" onClick={() => zoomBy(0.1)}>+</Button>
          <Badge>{zoomText(crop)}</Badge>
          <span className="push" />
          <Button disabled={!photo} onClick={() => fit('fit')}>FIT TO FRAME</Button>
          <Button disabled={!photo} onClick={() => fit('fill')}>FILL FRAME</Button>
          <Button onClick={() => change(turn)}>ROTATE 90°</Button>
          <Button disabled={isDefaultFraming(crop)} onClick={() => change(resetFraming)}>RESET CROP</Button>
          <p className="note pan">PAN: <b>X: {Math.round(crop.panX)} px Y: {Math.round(crop.panY)} px</b></p>
        </div>
        <div className="panel row tight tools">
          <span className="label" aria-hidden="true">MODE:</span>
          <Button pressed={!marking} onClick={() => setMarking(false)}>PAN</Button>
          <Button pressed={marking} title="Drag over phone numbers, signs, plates or faces to pixelate them" onClick={() => setMarking(true)}>PIXELATE</Button>
          <label className="label" htmlFor="brush">SIZE</label>
          <input id="brush" type="range" min={BRUSH.min} max={BRUSH.max} value={brush} title="A bigger brush also makes bigger squares" onChange={({ target }) => setBrush(target.valueAsNumber)} />
          <Button disabled={!canUndo} onClick={undo}>UNDO MARK</Button>
          <Button disabled={!crop.strokes.length} onClick={clearMarks}>CLEAR MARKS</Button>
          <p className="note push-left">{marking ? 'Pixelate marks are burned into the export' : 'Arrow keys nudge. Shift for bigger steps'}</p>
        </div>
        <div className="row tight end">
          <Button onClick={onClose}>CANCEL</Button>
          <Button look="primary" disabled={!photo} onClick={save}>SAVE CHANGES</Button>
        </div>
      </div>
    </Dialog>
  );
}

async function smaller({ media }: Shot): Promise<Picture> {
  const photo = await decode(media.file);
  const scale = EDITED_AT / Math.max(photo.width, photo.height);
  if (scale >= 1) return photo;
  const { canvas, context } = canvasOf(Math.round(photo.width * scale), Math.round(photo.height * scale));
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();
  return canvas;
}
