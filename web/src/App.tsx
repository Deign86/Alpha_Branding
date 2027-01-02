import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import logo from '../../src/Alpha.Branding/Assets/logo_phoenix.png';
import { CropEditor } from './CropEditor.tsx';
import type { CropRequest } from './CropEditor.tsx';
import { Preview } from './Preview.tsx';
import { QuestionDialog } from './QuestionDialog.tsx';
import { Badge, Button, FileButton } from './controls.tsx';
import { isDefaultFraming, zoomText } from './engine/framing.ts';
import { fileName } from './engine/names.ts';
import { PHOTO_TYPES, TEMPLATE_TYPES, VIDEO_TYPES, accept } from './engine/photo.ts';
import { aspectRatio, dimensions } from './engine/templates.ts';
import { Studio, canPair, hasCustomCrop, selectionSummary, unsaved } from './studio.ts';
import type { Branded, Staged, State } from './studio.ts';
import { useNewerVersion } from './update.ts';

const MEDIA = accept(PHOTO_TYPES, VIDEO_TYPES);
const studio = new Studio();

export function App() {
  const state = useSyncExternalStore(studio.subscribe, () => studio.state);
  const [crop, setCrop] = useState<CropRequest>();
  const [previewed, setPreviewed] = useState<string>();
  const dragging = useDroppedFiles();

  useEffect(() => void studio.openTemplates(), []);
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (unsaved(studio.state)) event.preventDefault();
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, []);

  const editStaged = (item: Staged) => setCrop({
    title: item.file.name, left: { media: item, crop: item.crop }, overlay: () => studio.overlay(), onSave: (left) => studio.cropStaged(item.id, left),
  });
  const editResult = ({ id, name, plan, overlay }: Branded) => {
    if (plan.type === 'video') return;
    setCrop({
      title: name, left: plan.left, right: plan.type === 'pair' ? plan.right : undefined, overlay: async () => overlay,
      onSave: (left, right) => void studio.cropResult(id, left, right),
    });
  };

  return (
    <>
      <main className="page">
        <Header state={state} />
        <Controls state={state} />
        {state.results.length ? <Results state={state} onEdit={editResult} onPreview={setPreviewed} />
          : state.staged.length ? <Selection state={state} onEdit={editStaged} />
          : <Empty busy={state.busy} />}
      </main>
      {dragging && <div className="drop" aria-hidden="true" />}
      {crop && <CropEditor request={crop} onClose={() => setCrop(undefined)} />}
      {previewed && <Preview results={state.results} id={previewed} busy={state.busy} onShow={setPreviewed} onSave={(id) => studio.save(id)} onClose={() => setPreviewed(undefined)} />}
      {state.question && <QuestionDialog question={state.question} />}
      <UpdateNotice />
    </>
  );
}

/** Files can be dropped anywhere on the page. */
function useDroppedFiles(): boolean {
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const over = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      setDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      setDragging(false);
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      // An open editor or preview has the page for itself.
      if (!document.querySelector('dialog[open]')) void studio.drop([...event.dataTransfer.files]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, []);
  return dragging;
}

function Header({ state }: { state: State }) {
  return (
    <header className="panel header">
      <img src={logo} alt="" width="44" height="44" />
      <div className="brand">
        <h1>ALPHA PREMIER <span>| REALTY</span> <Badge>GROUP OF COMPANIES</Badge></h1>
        <p>Official Property Listing Watermarking &amp; Studio Suite</p>
      </div>
      <p className="summary">{selectionSummary(state.staged)}</p>
    </header>
  );
}

function applyHint({ staged, results, edited, branded }: State): string {
  if (!staged.length || !results.length) return '';
  if (edited) return 'Unsaved edits in current session.';
  return staged.map((item) => item.id).join('\n') === branded ? '' : `${staged.length} item(s) staged. Applying branding will start a new session.`;
}

function Controls({ state }: { state: State }) {
  const { busy, results, templates, templateId } = state;
  const template = templates.find((each) => each.id === templateId);
  return (
    <section className="panel controls" aria-label="Branding">
      <div className="row setup">
        <FileButton look="hero" accept={MEDIA} multiple disabled={busy} onFiles={(files) => void studio.select(files)}>SELECT MEDIA</FileButton>
        <div className="field">
          <label htmlFor="prefix">FILENAME PREFIX</label>
          <input id="prefix" value={state.prefix} disabled={busy} spellCheck={false} autoComplete="off" onChange={(event) => studio.setPrefix(event.target.value)} />
          <p className="note one-line">Preview: <b>{fileName(state.prefix, 0, results.length || 10)}</b></p>
        </div>
        <div className="field">
          <div className="row tight">
            <label htmlFor="template">BRANDING TEMPLATE</label>
            {template && <Badge>{aspectRatio(template)}</Badge>}
          </div>
          <div className="row tight">
            <select id="template" value={templateId} disabled={busy} onChange={(event) => studio.chooseTemplate(event.target.value)}>
              {templates.map((each) => <option key={each.id} value={each.id}>{each.name}</option>)}
            </select>
            <FileButton accept={accept(TEMPLATE_TYPES)} disabled={busy} onFiles={([file]) => file && void studio.importTemplate(file)}>+ IMPORT</FileButton>
            {template?.file && <Button disabled={busy} onClick={() => void studio.deleteTemplate()}>DELETE</Button>}
          </div>
          <p className="note">{template && dimensions(template)}</p>
        </div>
      </div>
      <div className="row actions">
        <p className="hint">{applyHint(state)}</p>
        <Button look="primary" disabled={busy || !state.staged.length} onClick={() => void studio.apply()}>APPLY BRANDING</Button>
        <Button disabled={busy || !results.length} onClick={() => void studio.exportZip()}>EXPORT ZIP</Button>
        <Button disabled={busy || !results.length} onClick={() => void studio.exportFiles()}>EXPORT FILES</Button>
      </div>
      <div className="row status">
        <p role="status"><b>STATUS:</b> {state.status}</p>
        <progress value={state.progress} max={1} aria-label="Progress" />
      </div>
    </section>
  );
}

function SectionHeader({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <div className="panel section-header">
      <div>
        <h2>{title}</h2>
        <p className="note">{detail}</p>
      </div>
      <div className="row tight">{children}</div>
    </div>
  );
}

function Selection({ state, onEdit }: { state: State; onEdit: (item: Staged) => void }) {
  const { busy, staged, layout } = state;
  return (
    <section aria-label="Selected media">
      <SectionHeader title={`SELECTED MEDIA (${staged.length})`} detail="Ready to process. Click APPLY BRANDING to watermark.">
        <Button disabled={busy} pressed={layout === 'combine'} onClick={() => studio.setLayout('combine')}>COMBINE IMAGES</Button>
        <Button disabled={busy} pressed={layout === 'separate'} onClick={() => studio.setLayout('separate')}>KEEP SEPARATE</Button>
        <span className="push" />
        <Button disabled={busy} onClick={() => studio.resetAllStaged()}>RESET ALL CROPS</Button>
        <FileButton accept={MEDIA} multiple disabled={busy} onFiles={(files) => studio.add(files)}>ADD MORE</FileButton>
        <Button disabled={busy} onClick={() => void studio.clearSelection()}>CLEAR ALL</Button>
      </SectionHeader>
      <ul className="cards">
        {staged.map((item) => <StagedCard key={item.id} item={item} state={state} onEdit={() => onEdit(item)} />)}
      </ul>
    </section>
  );
}

const sizeText = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function StagedCard({ item, state, onEdit }: { item: Staged; state: State; onEdit: () => void }) {
  const { busy, staged } = state;
  const { file, crop, solo } = item;
  const partner = staged.find((other) => other.id === item.partner);
  const candidates = staged.filter((other) => other.id !== item.id && canPair(other));
  return (
    <li className={`card ${partner ? 'paired' : ''}`} aria-label={file.name}>
      <Thumbnail picture={item.picture} video={item.kind === 'video'} duration={item.duration} />
      <p className="row tight"><b className="one-line">{file.name}</b><span className="note push-left">{sizeText(file.size)}</span></p>
      <p className="row tight badges">
        {!isDefaultFraming(crop) && <Badge>CROPPED ({zoomText(crop)})</Badge>}
        {crop.strokes.length > 0 && <Badge>PIXELATED</Badge>}
        {solo && <Badge>SOLO</Badge>}
        {partner && <Badge>PAIRED: {partner.file.name}</Badge>}
      </p>
      {item.kind === 'image' && (
        <div className="grid-2">
          <Button disabled={busy || !item.picture} onClick={onEdit}>EDIT CROP</Button>
          <Button disabled={busy} pressed={solo} title="Keeps this photo on its own instead of pairing it" onClick={() => studio.toggleSolo(item.id)}>SOLO</Button>
          {partner ? <Button disabled={busy} onClick={() => studio.unpair(item.id)}>UNPAIR</Button> : (
            <select className="button" aria-label={`Pair ${file.name} with`} value="" disabled={busy || !canPair(item) || !candidates.length} onChange={(event) => studio.pair(item.id, event.target.value)}>
              <option value="">PAIR WITH…</option>
              {candidates.map((other) => <option key={other.id} value={other.id}>{other.file.name}</option>)}
            </select>
          )}
          <Button disabled={busy || isDefaultFraming(crop)} onClick={() => studio.resetStaged(item.id)}>RESET CROP</Button>
        </div>
      )}
      <Button disabled={busy} onClick={() => studio.remove(item.id)}>REMOVE FROM SELECTION</Button>
    </li>
  );
}

function Results({ state, onEdit, onPreview }: { state: State; onEdit: (result: Branded) => void; onPreview: (id: string) => void }) {
  const { busy, results } = state;
  return (
    <section aria-label="Branded output">
      <SectionHeader title={`BRANDED OUTPUT (${results.length})`} detail="Review, fine-tune crops, then export.">
        <Button disabled={busy} onClick={() => void studio.resetAllResults()}>RESET ALL CROPS</Button>
        <Button disabled={busy} onClick={() => void studio.clearSession()}>CLEAR SESSION</Button>
      </SectionHeader>
      <ul className="cards">
        {results.map((result) => (
          <li key={result.id} className="card" aria-label={result.name}>
            <button type="button" className="open" aria-label={`Preview ${result.name}`} onClick={() => onPreview(result.id)}>
              <Thumbnail picture={result.picture} video={result.kind === 'video'} duration={result.duration} />
            </button>
            <p className="row tight"><b className="one-line gold">{result.name}</b>{hasCustomCrop(result) && <Badge>CUSTOM CROP</Badge>}</p>
            <div className="grid-2">
              <Button onClick={() => onPreview(result.id)}>PREVIEW</Button>
              <Button disabled={busy} onClick={() => studio.save(result.id)}>SAVE</Button>
              {result.kind === 'image' && (
                <>
                  <Button disabled={busy} onClick={() => onEdit(result)}>EDIT CROP</Button>
                  <Button disabled={busy || !hasCustomCrop(result)} onClick={() => void studio.resetResult(result.id)}>RESET</Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Thumbnail({ picture, video, duration }: { picture?: string | null; video: boolean; duration?: string }) {
  return (
    <div className="thumbnail">
      {picture ? <img src={picture} alt="" /> : <p className="note">{picture === null ? "Can't open this file" : 'Opening…'}</p>}
      {video && <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M9.5 7.5v9l7-4.5z" /></svg>}
      {duration && <span>{duration}</span>}
    </div>
  );
}

function Empty({ busy }: { busy: boolean }) {
  return (
    <section className="empty" aria-label="Start">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 16.5 5-5 4 4 2.5-2.5 5.5 5.5" /><circle cx="15.5" cy="9.5" r="1.5" /></svg>
      <h2>Drop property photos and videos here</h2>
      <p>JPG, PNG, HEIC, WEBP and BMP photos, MP4 and MOV videos. Portrait shots are paired side by side automatically. Nothing is uploaded: your files stay on this device.</p>
      <FileButton look="primary" accept={MEDIA} multiple disabled={busy} onFiles={(files) => void studio.select(files)}>SELECT MEDIA TO BEGIN</FileButton>
    </section>
  );
}

function UpdateNotice() {
  const { ready, later } = useNewerVersion();
  if (!ready) return null;
  return (
    <aside className="panel update" role="status">
      <p>A new version of Branding Studio is ready.</p>
      <div className="row tight">
        <Button onClick={later}>Later</Button>
        <Button look="primary" onClick={() => location.reload()}>Update and restart</Button>
      </div>
    </aside>
  );
}
