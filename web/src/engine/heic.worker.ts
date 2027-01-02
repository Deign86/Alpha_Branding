import libheif from 'libheif-js/wasm-bundle.js';

// Opens an iPhone's HEIC photo off the page, so the page stays usable meanwhile. Answers null when it can't.

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  self.postMessage(await open(file).catch(() => null));
};

async function open(file: File): Promise<ImageData | null> {
  const images = new libheif.HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()));
  const image = images.find((one) => one.is_primary()) ?? images[0];
  if (!image) return null;
  const pixels = new ImageData(image.get_width(), image.get_height());
  return new Promise((done) => image.display(pixels, done));
}
