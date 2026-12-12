/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import fs from 'node:fs';
import path from 'node:path';

export const initializeChromiumLocalState = (localStatePath: string) => {
  if (fs.existsSync(localStatePath)) return;
  const tempDirectory = fs.mkdtempSync(
    path.join(path.dirname(localStatePath), '.chromeless-state-'),
  );
  const tempPath = path.join(tempDirectory, 'Local State');
  try {
    fs.writeFileSync(tempPath, '{"profile":{"info_cache":{}}}', { flag: 'wx', mode: 0o600 });
    try {
      // Linking publishes a complete file without replacing one created by another process.
      fs.linkSync(tempPath, localStatePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  } finally {
    fs.rmSync(tempDirectory, { recursive: true, force: true });
  }
};
