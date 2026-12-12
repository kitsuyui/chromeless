/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { Jimp } from 'jimp';

const run = promisify(execFile);

export const renderIconVariants = async (
  input: string,
  output: string,
  sizes = [16, 32, 128, 256, 512],
) => {
  const image = await Jimp.read(input);
  await fs.mkdir(output, { recursive: true });
  for (const size of sizes) {
    for (const scale of [1, 2]) {
      const pixels = size * scale;
      const name = `icon_${size}x${size}${scale === 2 ? '@2x' : ''}`;
      await image
        .clone()
        .resize({ w: pixels, h: pixels })
        .write(`${path.join(output, name)}.png`);
    }
  }
};

// Use the macOS encoder so the unpacked worker needs no native Node modules.
export const renderAppIcon = async (input: string, destination: string) => {
  const iconset = path.join(path.dirname(destination), 'app.iconset');
  await renderIconVariants(input, iconset);
  await run('/usr/bin/iconutil', ['--convert', 'icns', '--output', destination, iconset]);
};
