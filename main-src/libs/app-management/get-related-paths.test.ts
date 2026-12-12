/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import getRelatedPaths from './get-related-paths';

const baseInput = {
  homePath: '/Users/alice',
  installationPath: '~/Applications/Chromeless Apps',
  userDataPath: '/Users/alice/Library/Application Support/Chromeless',
};

describe('getRelatedPaths', () => {
  it.each([
    'chrome',
    'chrome/tabs',
    'chromium',
    'chromium/tabs',
  ])('returns the bundle and profile for %s', (engine) => {
    expect(
      getRelatedPaths({
        ...baseInput,
        appObj: {
          engine,
          id: 'mail',
        },
      }),
    ).toEqual([
      {
        path: path.join('/Users/alice', 'Applications', 'Chromeless Apps', 'mail.app'),
        type: 'app',
      },
      {
        path: path.join(
          '/Users/alice/Library/Application Support/Chromeless',
          'ChromiumProfiles',
          'mail',
        ),
        type: 'data',
      },
    ]);
  });

  it.each([
    'retired/tabs',
    'unknown',
    'chrome/other',
  ])('leaves the profile alone for %s', (engine) => {
    expect(getRelatedPaths({ ...baseInput, appObj: { engine, id: 'mail' } })).toEqual([
      {
        path: path.join('/Users/alice', 'Applications', 'Chromeless Apps', 'mail.app'),
        type: 'app',
      },
    ]);
  });

  it('rejects unsafe IDs before resolving data paths', () => {
    expect(() => getRelatedPaths({ ...baseInput, appObj: { engine: 'chrome', id: '..' } })).toThrow(
      'Invalid application ID',
    );
  });
});
