import {
  ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, Conversion, Input, Mp4OutputFormat, Output, QUALITY_HIGH,
  getFirstEncodableVideoCodec,
} from 'mediabunny';
import type { InputVideoTrack } from 'mediabunny';
import { TARGET } from './framing.ts';
import { canvasOf } from './render.ts';

// Branding a video in the browser, by its own encoder (WebCodecs): the clip fitted on black, 1200 x 1000, under the
// template, with its sound. This file and Mediabunny are fetched only when a video is chosen.

const SIZE = { width: TARGET.width, height: TARGET.height };

/** H.264 plays everywhere. The others are for a browser that can't make it. */
const CODECS = ['avc', 'hevc', 'vp9', 'av1'] as const;

async function opened<Result>(file: Blob, use: (input: Input, track: InputVideoTrack) => Promise<Result>): Promise<Result> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('It has no video track.');
    if (!(await track.canDecode())) throw new Error("This browser can't play this kind of video. Try Chrome or Edge, or the desktop app.");
    return await use(input, track);
  } finally {
    input.dispose();
  }
}

export interface VideoCard {
  readonly picture: HTMLCanvasElement | OffscreenCanvas;
  readonly duration: string;
}

export function videoCard(file: Blob): Promise<VideoCard> {
  return opened(file, async (input, track) => {
    const seconds = await input.computeDuration();
    const start = await track.getFirstTimestamp();
    const frame = await new CanvasSink(track, { width: 540 }).getCanvas(Math.max(start, Math.min(1, seconds / 2)));
    if (!frame) throw new Error('It has no pictures.');
    return { picture: frame.canvas, duration: durationText(seconds) };
  });
}

export function durationText(seconds: number): string {
  const total = Math.round(seconds);
  const two = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours > 0 ? `${hours}:${two(minutes)}:${two(total % 60)}` : `${minutes}:${two(total % 60)}`;
}

export interface BrandedVideo {
  readonly blob: Blob;
  /** The clip has sound this browser could not put in. */
  readonly soundLost: boolean;
}

export function brandVideo(file: Blob, overlay: HTMLCanvasElement, onProgress: (part: number) => void): Promise<BrandedVideo> {
  return opened(file, async (input, track) => {
    const codec = await getFirstEncodableVideoCodec([...CODECS], { ...SIZE, quality: QUALITY_HIGH });
    if (!codec) throw new Error("This browser can't make videos. Try Chrome or Edge, or the desktop app.");
    const { canvas, context } = canvasOf(TARGET.width, TARGET.height);
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const conversion = await Conversion.init({
      input,
      output,
      // Where a phone filmed it is not for a public listing.
      tags: {},
      video: (each) => each.id !== track.id ? { discard: true } : {
        codec,
        quality: QUALITY_HIGH,
        forceTranscode: true,
        allowTransformationMetadata: false,
        processedWidth: TARGET.width,
        processedHeight: TARGET.height,
        process: (sample) => {
          const scale = Math.min(TARGET.width / sample.displayWidth, TARGET.height / sample.displayHeight);
          const width = Math.round(sample.displayWidth * scale);
          const height = Math.round(sample.displayHeight * scale);
          context.fillStyle = 'black';
          context.fillRect(0, 0, TARGET.width, TARGET.height);
          sample.draw(context, Math.round((TARGET.width - width) / 2), Math.round((TARGET.height - height) / 2), width, height);
          context.drawImage(overlay, 0, 0);
          return canvas;
        },
      },
      showWarnings: false,
    });
    if (!conversion.utilizedTracks.some((used) => used.id === track.id)) throw new Error("This browser can't brand this kind of video. Try Chrome or Edge, or the desktop app.");
    conversion.onProgress = onProgress;
    await conversion.execute();
    if (!target.buffer) throw new Error('The video could not be saved.');
    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      soundLost: conversion.discardedTracks.some(({ track: lost }) => lost.type === 'audio'),
    };
  });
}
