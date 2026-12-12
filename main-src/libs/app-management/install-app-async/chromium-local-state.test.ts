/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { initializeChromiumLocalState } from './chromium-local-state';

it('initializes a new profile without overwriting an existing browser state', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-local-state-'));
  try {
    const target = path.join(directory, 'Local State');
    initializeChromiumLocalState(target);
    expect(JSON.parse(fs.readFileSync(target, 'utf8'))).toEqual({ profile: { info_cache: {} } });
    fs.writeFileSync(target, '{"os_crypt":{"encrypted_key":"keep-me"}}');
    initializeChromiumLocalState(target);
    expect(fs.readFileSync(target, 'utf8')).toBe('{"os_crypt":{"encrypted_key":"keep-me"}}');
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
