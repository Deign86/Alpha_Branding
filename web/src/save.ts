import { Zip, ZipPassThrough } from 'fflate';

// Giving the branded files to the person: the browser's downloads, a ZIP, or a folder they choose.

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser reads it after this returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** One folder of files. JPEGs and MP4s are already as small as they get, so they go in as they are. */
export async function zip(folder: string, files: readonly { blob: Blob; name: string }[]): Promise<Blob> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let failed: Error | null = null;
  const archive = new Zip((error, part) => {
    failed ??= error;
    if (part) parts.push(new Uint8Array(part));
  });
  for (const { blob, name } of files) {
    const entry = new ZipPassThrough(`${folder}/${name}`);
    archive.add(entry);
    entry.push(new Uint8Array(await blob.arrayBuffer()), true);
  }
  archive.end();
  if (failed) throw failed;
  return new Blob(parts, { type: 'application/zip' });
}

/** Chrome and Edge on a computer let the person choose a folder; elsewhere there is none, and each file is a download. */
export async function chooseFolder(): Promise<FileSystemDirectoryHandle | 'canceled' | undefined> {
  if (!window.showDirectoryPicker) return undefined;
  try {
    return await window.showDirectoryPicker({ mode: 'readwrite' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'canceled';
    throw error;
  }
}

export async function saveInto(folder: FileSystemDirectoryHandle, blob: Blob, name: string): Promise<void> {
  const file = await folder.getFileHandle(name, { create: true });
  const writing = await file.createWritable();
  await writing.write(blob);
  await writing.close();
}
