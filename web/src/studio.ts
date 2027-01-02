import { DEFAULT_CROP, isDefaultFraming, resetFraming } from './engine/framing.ts';
import type { Crop } from './engine/framing.ts';
import { DEFAULT_PREFIX, fileName, sanitize, zipName } from './engine/names.ts';
import type { MediaKind } from './engine/names.ts';
import { PHOTO_TYPES, VIDEO_TYPES, decode, isOneOf } from './engine/photo.ts';
import { describe, planBatch } from './engine/planner.ts';
import type { LayoutMode, Media, Plan } from './engine/planner.ts';
import { brandPhoto, renderOverlay, thumbnail } from './engine/render.ts';
import type { PhotoPlan } from './engine/render.ts';
import { CLASSIC, activeTemplate, dimensions, forgetTemplate, keepActive, keepTemplate, keptTemplates, openTemplate, readTemplate } from './engine/templates.ts';
import type { Template } from './engine/templates.ts';
import { chooseFolder, download, saveInto, zip } from './save.ts';

// What the page knows and does: StudioModel of the Mac app. The screens read `state` and call the methods.

export interface Staged extends Media {
  readonly crop: Crop;
  readonly solo: boolean;
  readonly partner?: string;
  /** Its small picture, once made; null when the file can't be opened. */
  readonly picture?: string | null;
  readonly portrait: boolean;
  readonly duration?: string;
}

export interface Branded {
  readonly id: string;
  readonly name: string;
  readonly kind: MediaKind;
  readonly blob: Blob;
  readonly url: string;
  readonly picture: string;
  readonly duration?: string;
  readonly index: number;
  readonly total: number;
  readonly plan: Plan;
  readonly overlay: HTMLCanvasElement;
}

export interface Question {
  readonly title: string;
  readonly message: string;
  /** The last is what Esc means. */
  readonly answers: readonly string[];
  readonly answer: (answer: string) => void;
}

export interface State {
  readonly staged: readonly Staged[];
  readonly results: readonly Branded[];
  readonly prefix: string;
  readonly layout: LayoutMode;
  readonly templates: readonly Template[];
  readonly templateId: string;
  readonly busy: boolean;
  readonly status: string;
  readonly progress: number;
  readonly edited: boolean;
  readonly exported: boolean;
  /** The ids the results were made from. */
  readonly branded: string;
  readonly question?: Question;
}

const CANCEL = 'Cancel';
const EXPORT = 'Export ZIP';
const DISCARD = 'Discard';
const ids = (items: readonly Media[]) => items.map((item) => item.id).join('\n');
const items = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;
const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const canPair = (item: Staged) => !item.solo && item.kind === 'image';
export const hasEdits = (item: Staged) => !isDefaultFraming(item.crop) || item.crop.strokes.length > 0 || item.solo || item.partner !== undefined;
export const hasCustomCrop = ({ plan }: Branded) =>
  plan.type !== 'video' && (!isDefaultFraming(plan.left.crop) || (plan.type === 'pair' && !isDefaultFraming(plan.right.crop)));

export function selectionSummary(staged: readonly Staged[]): string {
  const videos = staged.filter((item) => item.kind === 'video').length;
  const photos = staged.length - videos;
  if (!staged.length) return 'No media selected';
  if (!videos) return `${photos} photo(s) selected`;
  if (!photos) return `${videos} video(s) selected`;
  return `${staged.length} item(s) selected (${photos} photos, ${videos} videos)`;
}

/** There is work here that closing the page would lose. */
export const unsaved = (state: State) => state.busy || (state.results.length > 0 ? state.edited || !state.exported : state.staged.some(hasEdits));

export class Studio {
  state: State = {
    staged: [], results: [], prefix: DEFAULT_PREFIX, layout: 'combine', templates: [CLASSIC], templateId: CLASSIC.id,
    busy: false, status: 'Select property photos and videos to begin.', progress: 0, edited: false, exported: false, branded: '',
  };
  private readonly listeners = new Set<() => void>();
  /** The small pictures being made, which a batch waits for: they say which photos are portraits. */
  private readonly opening = new Map<string, Promise<void>>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(change: Partial<State>): void {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }

  private ask(title: string, message: string, ...answers: string[]): Promise<string> {
    return new Promise((done) => {
      this.set({ question: { title, message, answers, answer: (answer) => {
        this.set({ question: undefined });
        done(answer);
      } } });
    });
  }

  private async working(work: () => Promise<void>, failed: (why: string) => string): Promise<boolean> {
    this.set({ busy: true });
    try {
      await work();
      return true;
    } catch (error) {
      this.set({ status: failed(reason(error)) });
      return false;
    } finally {
      this.set({ busy: false });
    }
  }

  // Choosing media

  /** SELECT MEDIA: the files take the place of what is there. */
  async select(files: readonly File[]): Promise<void> {
    const { staged, results } = this.state;
    if (!results.length && staged.some(hasEdits)) {
      const answer = await this.ask('Discard edits?',
        `Replace the ${staged.length} selected items? Their crop, pixelate and pairing edits will be lost. Use ADD MORE to keep them.`, 'Replace', CANCEL);
      if (answer !== 'Replace') return;
    }
    await this.load(files);
  }

  /** Files dropped on the page. Adding to what is selected keeps its edits. */
  async drop(files: readonly File[]): Promise<void> {
    if (this.state.busy || this.state.question) return;
    if (this.state.staged.length && !this.state.results.length) this.add(files);
    else await this.load(files);
  }

  private async load(files: readonly File[]): Promise<void> {
    const media = supported(files);
    if (!media.length) return this.set({ status: 'No supported photos or videos in that selection.' });
    const go = await this.endSession('Start a new branding session?',
      'You have unsaved edits in the current session. Loading a new batch replaces the current items and discards those edits.',
      'Starting a new session replaces the branded items in the current session. Export them first, discard them, or cancel?');
    if (!go) return;
    this.stage(media);
    this.set({ status: `${selectionSummary(this.state.staged)}. Click APPLY BRANDING to watermark.` });
  }

  add(files: readonly File[]): void {
    const { staged } = this.state;
    const added = supported(files).filter((media) => !staged.some((item) => item.id === media.id));
    if (added.length) this.stage([...staged, ...added]);
    this.set({ status: added.length ? `Added ${items(added.length)} to the selection.` : 'No new supported files to add.' });
  }

  remove(id: string): void {
    const item = this.item(id);
    if (!item) return;
    this.stage(this.state.staged.filter((other) => other !== item));
    this.set({ status: `Removed ${item.file.name} from the selection.` });
  }

  async clearSelection(): Promise<void> {
    const { staged } = this.state;
    if (staged.some(hasEdits)) {
      const answer = await this.ask('Discard edits?',
        `Remove all ${staged.length} selected items? Their crop, pixelate and pairing edits will be lost.`, 'Remove All', CANCEL);
      if (answer !== 'Remove All') return;
    }
    this.stage([]);
    this.set({ status: `Removed ${items(staged.length)} from the selection.` });
  }

  async clearSession(): Promise<void> {
    const go = await this.endSession('Clear all branded items?',
      'You have unsaved edits in the current session. Clearing removes every branded item and the selection, and discards those edits.',
      'Clearing removes every branded item and the selection. Export them first if you still need them.');
    if (!go) return;
    this.stage([]);
    this.set({ status: 'Cleared the session. Select media to start again.' });
  }

  private item = (id: string) => this.state.staged.find((item) => item.id === id);

  private stage(media: readonly (Media | Staged)[]): void {
    const { staged } = this.state;
    const here = new Set(media.map((item) => item.id));
    for (const gone of staged) {
      if (here.has(gone.id)) continue;
      this.opening.delete(gone.id);
      if (gone.picture) release(gone.picture);
    }
    this.set({
      staged: media.map((each) => {
        const item = this.item(each.id) ?? { ...each, crop: DEFAULT_CROP, solo: false, portrait: false };
        return item.partner && !here.has(item.partner) ? { ...item, partner: undefined } : item;
      }),
    });
    for (const item of this.state.staged) {
      if (item.picture === undefined && !this.opening.has(item.id)) this.opening.set(item.id, this.open(item));
    }
  }

  private change(id: string, change: Partial<Staged>): void {
    this.set({ staged: this.state.staged.map((item) => (item.id === id ? { ...item, ...change } : item)) });
  }

  /** Makes an item's small picture. One at a time: a phone has no room for twenty open photos. */
  private async open(item: Media): Promise<void> {
    await Promise.all(this.opening.values());
    if (!this.item(item.id)) return;
    const found = await look(item).catch(() => ({ picture: null }));
    if (this.item(item.id)) this.change(item.id, found);
    else if (found.picture) release(found.picture);
  }

  // Before branding

  setLayout = (layout: LayoutMode) => this.set({ layout });

  pair(id: string, partner: string): void {
    const left = this.item(id);
    const right = this.item(partner);
    if (!left || !right || left === right || !canPair(left) || !canPair(right)) return;
    this.unpair(id);
    this.unpair(partner);
    this.change(id, { partner });
    this.change(partner, { partner: id });
    this.set({ status: `Paired ${left.file.name} with ${right.file.name}.` });
  }

  unpair(id: string): void {
    this.set({ staged: this.state.staged.map((item) => (item.id === id || item.partner === id ? { ...item, partner: undefined } : item)) });
  }

  toggleSolo(id: string): void {
    const item = this.item(id);
    if (!item) return;
    if (!item.solo) this.unpair(id);
    this.change(id, { solo: !item.solo });
  }

  cropStaged = (id: string, crop: Crop) => this.change(id, { crop });

  resetStaged(id: string): void {
    const item = this.item(id);
    if (item) this.cropStaged(id, resetFraming(item.crop));
  }

  resetAllStaged(): void {
    this.set({
      staged: this.state.staged.map((item) => ({ ...item, crop: resetFraming(item.crop) })),
      status: 'All staged image crops have been reset to default.',
    });
  }

  // Branding

  async apply(): Promise<void> {
    const go = await this.endSession('Start a new branding session?',
      'You have unsaved edits in the current session. Applying branding replaces the current items and discards those edits.',
      'Applying branding replaces the branded items in the current session. Export them first, discard them, or cancel?');
    if (!go) return;
    await this.working(async () => {
      this.set({ status: 'Analyzing media files…', progress: 0 });
      await Promise.all(this.opening.values());
      const { staged, layout } = this.state;
      const plans = planBatch(staged, layout);
      const overlay = await this.overlay();
      const problems: string[] = [];
      const silent: string[] = [];
      for (const [index, plan] of plans.entries()) {
        this.set({ status: `Processing ${index + 1} of ${plans.length} (${describe(plan)})…` });
        try {
          const made = plan.type === 'video'
            ? await this.video(plan.media, overlay, index, plans.length, () => silent.push(plan.media.file.name))
            : photoFiles(await brandPhoto(plan, overlay));
          const kind = plan.type === 'video' ? 'video' : 'image';
          const name = fileName(this.state.prefix, index, plans.length, kind);
          this.set({ results: [...this.state.results, { id: crypto.randomUUID(), name, kind, index, total: plans.length, plan, overlay, ...made }] });
        } catch (error) {
          problems.push(`${describe(plan)} (${reason(error)})`);
        }
        this.set({ progress: (index + 1) / plans.length });
      }
      const { results } = this.state;
      const noun = results.some((result) => result.kind === 'video') ? 'item(s)' : 'image(s)';
      const skipped = problems.length
        ? `; skipped ${problems.length}: ${problems.join('; ')}. Replace or remove those files, then apply branding again.` : '.';
      const quiet = silent.length ? ` This browser could not keep the sound of ${silent.join(', ')}.` : '';
      this.set({ branded: ids(staged), status: `Completed ${results.length} ${noun}${skipped}${quiet}` });
    }, (why) => `Couldn't read the branding template ${this.template().name}. ${why}`);
  }

  private async video(media: Media, overlay: HTMLCanvasElement, index: number, total: number, onSilent: () => void) {
    const { brandVideo, videoCard } = await videoEngine();
    const { blob, soundLost } = await brandVideo(media.file, overlay, (part) => this.set({
      progress: Math.min(1, (index + part) / total),
      status: `Watermarking video ${index + 1} of ${total} (${Math.floor(part * 100)}%)…`,
    }));
    if (soundLost) onSilent();
    const card = await videoCard(blob);
    return { blob, url: URL.createObjectURL(blob), picture: URL.createObjectURL(await pictureOf(card.picture)), duration: card.duration };
  }

  private template = () => this.state.templates.find((template) => template.id === this.state.templateId) ?? CLASSIC;

  async overlay(): Promise<HTMLCanvasElement> {
    const picture = await openTemplate(this.template());
    const overlay = renderOverlay(picture);
    picture.close();
    return overlay;
  }

  /** Frames a branded photo again, under the template chosen now. */
  async cropResult(id: string, left: Crop, right?: Crop): Promise<void> {
    await this.working(async () => {
      const result = this.state.results.find((each) => each.id === id);
      if (!result || result.plan.type === 'video') return;
      const plan: PhotoPlan = result.plan.type === 'pair'
        ? { ...result.plan, left: { ...result.plan.left, crop: left }, right: { ...result.plan.right, crop: right ?? result.plan.right.crop } }
        : { ...result.plan, left: { ...result.plan.left, crop: left } };
      const overlay = await this.overlay();
      const made = photoFiles(await brandPhoto(plan, overlay));
      release(result.url);
      this.set({
        results: this.state.results.map((each) => (each.id === id ? { ...each, ...made, plan, overlay } : each)),
        edited: true, exported: false, status: `Updated crop for ${result.name}.`,
      });
    }, (why) => `Failed to update crop: ${why}`);
  }

  async resetResult(id: string): Promise<void> {
    const result = this.state.results.find((each) => each.id === id);
    if (!result || result.plan.type === 'video' || !hasCustomCrop(result)) return;
    const { plan } = result;
    await this.cropResult(id, resetFraming(plan.left.crop), plan.type === 'pair' ? resetFraming(plan.right.crop) : undefined);
  }

  async resetAllResults(): Promise<void> {
    const cropped = this.state.results.filter(hasCustomCrop);
    for (const result of cropped) await this.resetResult(result.id);
    this.set({ status: cropped.length ? `Reset crops on ${cropped.length} branded image(s).` : 'All branded images already use default framing.' });
  }

  setPrefix(prefix: string): void {
    const results = this.state.results.map((result) => ({ ...result, name: fileName(prefix, result.index, result.total, result.kind) }));
    this.set({ prefix, results, ...(results.length ? { edited: true, exported: false } : {}) });
  }

  // Saving

  save(id: string): void {
    const result = this.state.results.find((each) => each.id === id);
    if (!result) return;
    download(result.blob, result.name);
    this.set({ status: `Saved ${result.name}.`, ...(this.state.results.length === 1 ? { edited: false, exported: true } : {}) });
  }

  exportZip(): Promise<boolean> {
    return this.working(async () => {
      this.set({ status: 'Creating ZIP export…' });
      const { results, prefix } = this.state;
      const name = zipName(prefix);
      download(await zip(sanitize(prefix), results), name);
      this.set({ edited: false, exported: true, status: `ZIP export complete: ${name}.` });
    }, (why) => `Export failed: ${why}`);
  }

  async exportFiles(): Promise<void> {
    const { results } = this.state;
    await this.working(async () => {
      const folder = await chooseFolder();
      if (folder === 'canceled') return;
      this.set({ progress: 0 });
      for (const [index, { blob, name }] of results.entries()) {
        this.set({ status: `Saving ${index + 1} of ${results.length} (${name})…` });
        if (folder) await saveInto(folder, blob, name);
        else download(blob, name);
        this.set({ progress: (index + 1) / results.length });
      }
      this.set({ edited: false, exported: true, status: `Export complete: ${results.length} file(s) saved to ${folder?.name ?? 'your downloads'}.` });
    }, (why) => `Export failed: ${why}`);
  }

  // Templates

  async openTemplates(): Promise<void> {
    const kept = await keptTemplates().catch(() => []);
    const templates = [CLASSIC, ...kept];
    const active = activeTemplate();
    this.set({ templates, templateId: templates.some((template) => template.id === active) ? active : CLASSIC.id });
  }

  chooseTemplate(templateId: string): void {
    keepActive(templateId);
    this.set({ templateId });
    const template = this.template();
    this.set({ status: `Active template: ${template.name} (${dimensions(template)}).` });
  }

  async importTemplate(file: File): Promise<void> {
    await this.working(async () => {
      const template = await readTemplate(file);
      const kept = await keepTemplate(template).then(() => 'saved and activated', () => 'activated until this page is closed');
      this.set({ templates: [...this.state.templates, template] });
      this.chooseTemplate(template.id);
      this.set({ status: `Template '${template.name}' ${kept} (${dimensions(template)}).` });
    }, (why) => `Invalid template: ${why}`);
  }

  async deleteTemplate(): Promise<void> {
    const template = this.template();
    const answer = await this.ask('Delete template?', `Delete the branding template "${template.name}"? This can't be undone.`, 'Delete', CANCEL);
    if (answer !== 'Delete') return;
    await this.working(async () => {
      await forgetTemplate(template.id);
      this.set({ templates: this.state.templates.filter((each) => each !== template) });
      this.chooseTemplate(CLASSIC.id);
      this.set({ status: `Template '${template.name}' deleted.` });
    }, (why) => `The template could not be deleted: ${why}`);
  }

  // The session

  /** Asks before something ends a session with branded items. True when it may go on. */
  private async endSession(title: string, edited: string, active: string): Promise<boolean> {
    const { state } = this;
    if (state.results.length && (state.edited || !state.exported)) {
      const answer = await this.ask(title, state.edited ? edited : active, EXPORT, DISCARD, CANCEL);
      if (answer === CANCEL) {
        this.set({ status: 'Canceled. Current session retained.' });
        return false;
      }
      if (answer === EXPORT && !(await this.exportZip())) return false;
    }
    for (const result of this.state.results) {
      release(result.url);
      if (result.picture !== result.url) release(result.picture);
    }
    this.set({ results: [], edited: false, exported: false });
    return true;
  }
}

/** Fetched with the first video, which a page left open through a new version can find gone. */
const videoEngine = () => import('./engine/video.ts').catch(() => {
  throw new Error('The video tools did not arrive. Check the internet connection, or open the page again.');
});

function supported(files: readonly File[]): Media[] {
  const found = new Map<string, Media>();
  for (const file of files) {
    const kind = isOneOf(VIDEO_TYPES, file) ? 'video' : isOneOf(PHOTO_TYPES, file) ? 'image' : undefined;
    // A page is never told where a file is, so its name, size and time stand for it.
    const id = `${file.name}/${file.size}/${file.lastModified}`;
    if (kind) found.set(id, { id, file, kind });
  }
  return [...found.values()];
}

async function look({ kind, file }: Media): Promise<Pick<Staged, 'picture' | 'portrait' | 'duration'>> {
  if (kind === 'video') {
    const { videoCard } = await videoEngine();
    const { picture, duration } = await videoCard(file);
    return { picture: URL.createObjectURL(await pictureOf(picture)), duration, portrait: false };
  }
  const photo = await decode(file);
  const portrait = photo.height > photo.width;
  const picture = await thumbnail(photo);
  photo.close();
  return { picture: URL.createObjectURL(picture), portrait };
}

async function pictureOf(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Blob> {
  return thumbnail(await createImageBitmap(canvas));
}

/** Lets go of a picture's memory, once the page has stopped drawing it. */
const release = (url: string) => void setTimeout(() => URL.revokeObjectURL(url), 1_000);

function photoFiles(blob: Blob) {
  const url = URL.createObjectURL(blob);
  return { blob, url, picture: url };
}
