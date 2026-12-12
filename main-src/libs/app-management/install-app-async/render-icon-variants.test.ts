/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Jimp } from 'jimp';
import { expect, it } from 'vitest';
import { renderIconVariants } from './render-icon-variants';

it('creates readable PNG variants in the requested sizes', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-icons-'));
  try {
    const source = path.resolve('src/assets/default-icon.png');
    await renderIconVariants(source, directory, [16, 32]);
    for (const size of [16, 32]) {
      const image = await Jimp.read(path.join(directory, `icon_${size}x${size}.png`));
      expect([image.width, image.height]).toEqual([size, size]);
      const retina = await Jimp.read(path.join(directory, `icon_${size}x${size}@2x.png`));
      expect([retina.width, retina.height]).toEqual([size * 2, size * 2]);
    }
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
