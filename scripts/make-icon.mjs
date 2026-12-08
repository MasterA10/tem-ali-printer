#!/usr/bin/env node
/**
 * Builds the Windows icon sizes from the canonical Tem Ali logo in
 * assets/icon.png. The source is an 8-bit RGBA PNG; this script has no image
 * package dependency so icon generation also works in the Windows build job.
 *
 *   node scripts/make-icon.mjs
 */

import { inflateSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'assets', 'icon.png'));

function decodeRgbaPng(input) {
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat = [];
  for (let offset = 8; offset < input.length;) {
    const length = input.readUInt32BE(offset);
    const type = input.toString('ascii', offset + 4, offset + 8);
    const data = input.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') idat.push(data);
    offset += length + 12;
    if (type === 'IEND') break;
  }
  if (bitDepth !== 8 || colorType !== 6 || interlace !== 0) {
    throw new Error('assets/icon.png must be a non-interlaced, 8-bit RGBA PNG.');
  }

  const bpp = 4;
  const rowBytes = width * bpp;
  const packed = inflateSync(Buffer.concat(idat));
  const rgba = Buffer.alloc(height * rowBytes);
  let inputOffset = 0;
  for (let y = 0; y < height; y++) {
    const filter = packed[inputOffset++];
    const row = y * rowBytes;
    const prev = row - rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const raw = packed[inputOffset++];
      const left = x >= bpp ? rgba[row + x - bpp] : 0;
      const above = y > 0 ? rgba[prev + x] : 0;
      const upperLeft = y > 0 && x >= bpp ? rgba[prev + x - bpp] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = above;
      else if (filter === 3) predictor = Math.floor((left + above) / 2);
      else if (filter === 4) {
        const p = left + above - upperLeft;
        const a = Math.abs(p - left), b = Math.abs(p - above), c = Math.abs(p - upperLeft);
        predictor = a <= b && a <= c ? left : b <= c ? above : upperLeft;
      } else if (filter !== 0) throw new Error(`Unsupported PNG filter ${filter}.`);
      rgba[row + x] = (raw + predictor) & 255;
    }
  }
  return { width, height, rgba };
}

function resize({ width, height, rgba }, size) {
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    const sy = (y + 0.5) * height / size - 0.5;
    const y0 = Math.max(0, Math.floor(sy)), y1 = Math.min(height - 1, y0 + 1);
    const fy = Math.max(0, sy - y0);
    for (let x = 0; x < size; x++) {
      const sx = (x + 0.5) * width / size - 0.5;
      const x0 = Math.max(0, Math.floor(sx)), x1 = Math.min(width - 1, x0 + 1);
      const fx = Math.max(0, sx - x0);
      const dst = (y * size + x) * 4;
      const samples = [
        [(y0 * width + x0) * 4, (1 - fx) * (1 - fy)],
        [(y0 * width + x1) * 4, fx * (1 - fy)],
        [(y1 * width + x0) * 4, (1 - fx) * fy],
        [(y1 * width + x1) * 4, fx * fy]
      ];
      let alpha = 0;
      const color = [0, 0, 0];
      for (const [src, weight] of samples) {
        const a = rgba[src + 3] / 255;
        alpha += a * weight;
        for (let c = 0; c < 3; c++) color[c] += rgba[src + c] * a * weight;
      }
      out[dst + 3] = Math.round(alpha * 255);
      for (let c = 0; c < 3; c++) out[dst + c] = alpha ? Math.round(color[c] / alpha) : 0;
    }
  }
  return out;
}

function dib(size, rgba) {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // color bitmap plus transparency mask
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  const pixels = Buffer.alloc(size * size * 4);
  const maskRow = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskRow * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const src = ((size - 1 - y) * size + x) * 4;
      const dst = (y * size + x) * 4;
      pixels[dst] = rgba[src + 2];
      pixels[dst + 1] = rgba[src + 1];
      pixels[dst + 2] = rgba[src];
      pixels[dst + 3] = rgba[src + 3];
      if (rgba[src + 3] === 0) mask[y * maskRow + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  header.writeUInt32LE(pixels.length + mask.length, 20);
  return Buffer.concat([header, pixels, mask]);
}

const image = decodeRgbaPng(source);
const sizes = [16, 32, 48, 256];
const frames = sizes.map((size) => ({ size, data: dib(size, resize(image, size)) }));
const directory = Buffer.alloc(6 + frames.length * 16);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(frames.length, 4);
let offset = directory.length;
for (let i = 0; i < frames.length; i++) {
  const { size, data } = frames[i];
  const entry = 6 + i * 16;
  directory[entry] = size === 256 ? 0 : size;
  directory[entry + 1] = size === 256 ? 0 : size;
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(data.length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += data.length;
}
writeFileSync(join(root, 'assets', 'icon.ico'), Buffer.concat([directory, ...frames.map((frame) => frame.data)]));
console.log('Wrote assets/icon.ico (16, 32, 48, 256) from assets/icon.png');
