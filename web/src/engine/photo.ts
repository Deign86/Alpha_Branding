// Opening a photo, upright: the browser turns it as its camera said.

export const PHOTO_TYPES = ['jpg', 'jpeg', 'jfif', 'png', 'bmp', 'webp', 'heic', 'heif'] as const;
export const VIDEO_TYPES = ['mp4', 'mov', 'm4v'] as const;
export const TEMPLATE_TYPES = ['png', 'jpg', 'jpeg', 'jfif', 'bmp', 'webp'] as const;

export const extension = (name: string) => /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
export const isOneOf = (types: readonly string[], file: File) => types.includes(extension(file.name));
export const accept = (...types: readonly (readonly string[])[]) => types.flat().map((type) => `.${type}`).join(',');

export async function decode(file: File): Promise<ImageBitmap> {
  const own = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => undefined);
  if (own) return own;
  // Safari opens an iPhone's HEIC photos itself. The other browsers need a decoder, fetched the first time one is met.
  if (/^hei[cf]$/.test(extension(file.name))) return decodeHeic(file);
  throw new Error(`Can't read ${file.name}.`);
}

function decodeHeic(file: File): Promise<ImageBitmap> {
  return new Promise((done, fail) => {
    const worker = new Worker(new URL('./heic.worker.ts', import.meta.url), { type: 'module' });
    const finish = (end: () => void) => {
      worker.terminate();
      end();
    };
    const refuse = () => finish(() => fail(new Error(`Can't read ${file.name}.`)));
    worker.onerror = refuse;
    worker.onmessage = ({ data }: MessageEvent<ImageData | null>) => {
      if (data) finish(() => createImageBitmap(data).then(done, fail));
      else refuse();
    };
    worker.postMessage(file);
  });
}
