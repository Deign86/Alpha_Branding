import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

type Look = 'primary' | 'secondary' | 'hero';

interface ButtonProps {
  readonly look?: Look;
  /** For a button that is one of a choice, or on and off. */
  readonly pressed?: boolean;
  readonly disabled?: boolean;
  readonly title?: string;
  readonly label?: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}

export function Button({ look = 'secondary', pressed, label, children, ...rest }: ButtonProps) {
  return <button type="button" className={`button ${look}`} aria-pressed={pressed} aria-label={label} {...rest}>{children}</button>;
}

interface FileButtonProps extends Omit<ButtonProps, 'onClick'> {
  readonly accept: string;
  readonly multiple?: boolean;
  readonly children: string;
  readonly onFiles: (files: File[]) => void;
}

export function FileButton({ accept, multiple, children, onFiles, ...rest }: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button {...rest} onClick={() => input.current?.click()}>{children}</Button>
      <input
        ref={input} type="file" hidden accept={accept} multiple={multiple} disabled={rest.disabled} aria-label={`Files for ${children}`}
        onChange={({ target }) => {
          const files = [...(target.files ?? [])];
          // So that the same file can be chosen again.
          target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}

export const Badge = ({ children }: { children: ReactNode }) => <span className="badge">{children}</span>;

/**
 * The keys of an open window, wherever the focus is. A button that is disabled as it is pressed leaves the focus on
 * nothing, where the window itself would hear no keys.
 */
export function useKeys(onKey: (event: KeyboardEvent) => void): void {
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
  });
  useEffect(() => {
    const hear = (event: KeyboardEvent) => latest.current(event);
    document.addEventListener('keydown', hear);
    return () => document.removeEventListener('keydown', hear);
  }, []);
}

interface DialogProps {
  readonly name: string;
  readonly className?: string;
  /** Esc, and the phone's back gesture. */
  readonly onCancel: () => void;
  readonly children: ReactNode;
}

/** A window over the page: the rest of it can't be reached until it closes, and the focus goes back after. */
export function Dialog({ name, className = '', onCancel, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog} className={className} aria-label={name}
      onCancel={(event) => {
        // A file chooser inside says cancel too.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onCancel();
      }}
    >
      {children}
    </dialog>
  );
}
