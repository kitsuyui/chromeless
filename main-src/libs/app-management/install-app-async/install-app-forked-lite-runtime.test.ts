/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { describe, expect, it } from 'vitest';

import { buildInstallRuntime } from './install-app-forked-lite-runtime';

describe('install app forked lite runtime', () => {
  it('builds Chrome runtime settings for site-specific apps', () => {
    expect(
      buildInstallRuntime({
        engine: 'chrome',
        homePath: '/Users/example',
        installationPath: '~/Applications/Chromeless Apps',
        id: 'mail',
        requireAdmin: 'true',
        url: 'https://mail.example',
      }),
    ).toEqual({
      allAppsPath: '/Users/example/Applications/Chromeless Apps',
      appFolderName: 'mail.app',
      finalPath: '/Users/example/Applications/Chromeless Apps/mail.app',
      requireAdmin: 'false',
      useTabs: false,
    });
  });

  it('builds Chromium runtime settings for browser instances and tabbed engines', () => {
    expect(
      buildInstallRuntime({
        engine: 'chrome/tabs',
        homePath: '/Users/example',
        installationPath: '/Applications/Custom Apps',
        id: 'docs',
        requireAdmin: 'true',
        url: null,
      }),
    ).toEqual({
      allAppsPath: '/Applications/Custom Apps',
      appFolderName: 'docs.app',
      finalPath: '/Applications/Custom Apps/docs.app',
      requireAdmin: 'true',
      useTabs: true,
    });
  });
});
