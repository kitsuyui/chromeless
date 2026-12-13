/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { expect, it } from 'vitest';
import { profileDetail } from './profile-detail';

it('shows only the host of the site alongside the browser and mode', () => {
  expect(profileDetail('chrome', 'https://user:pass@site.example:444/a?token=secret#id')).toBe(
    'site.example:444 · Google Chrome · Standard',
  );
  expect(profileDetail('chromium/tabs', 'https://site.example')).toBe(
    'site.example · Chromium · Tabbed',
  );
});
it('describes tabbed browser instances and handles old or invalid metadata', () => {
  expect(profileDetail('chrome', null)).toBe('Google Chrome · Browser with tabs');
  expect(profileDetail('chrome/tabs', 'bad URL')).toBe('Google Chrome · Tabbed');
  expect(profileDetail('unknown', 'https://site.example')).toMatch(/Legacy app/);
});
