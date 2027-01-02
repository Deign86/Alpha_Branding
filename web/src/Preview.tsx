import { Button, Dialog, useKeys } from './controls.tsx';
import type { Branded } from './studio.ts';

interface PreviewProps {
  readonly results: readonly Branded[];
  readonly id: string;
  readonly busy: boolean;
  readonly onShow: (id: string) => void;
  readonly onSave: (id: string) => void;
  readonly onClose: () => void;
}

export function Preview({ results, id, busy, onShow, onSave, onClose }: PreviewProps) {
  const index = results.findIndex((result) => result.id === id);
  const result = results[index];
  const go = (step: number) => {
    const next = results[index + step];
    if (next) onShow(next.id);
  };
  useKeys(({ key, target }) => {
    // The video's own controls use the arrows.
    if (target instanceof HTMLVideoElement) return;
    if (key === 'ArrowLeft') go(-1);
    if (key === 'ArrowRight') go(1);
  });
  if (!result) return null;
  return (
    <Dialog name="Preview" className="preview" onCancel={onClose}>
      <div className="fill">
        <div className="row">
          <h2 className="gold one-line">{result.name}</h2>
          <p className="note">{index + 1} of {results.length}</p>
          <span className="push" />
          <Button disabled={busy} onClick={() => onSave(result.id)}>SAVE</Button>
          <Button onClick={onClose}>CLOSE</Button>
        </div>
        <div className="stage">
          {result.kind === 'video'
            ? <video key={result.id} src={result.url} controls playsInline aria-label={result.name} />
            : <img src={result.url} alt={result.name} />}
        </div>
        <div className="row">
          <Button disabled={index === 0} onClick={() => go(-1)}>‹ PREVIOUS</Button>
          <span className="push" />
          <Button disabled={index === results.length - 1} onClick={() => go(1)}>NEXT ›</Button>
        </div>
      </div>
    </Dialog>
  );
}
