/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  getInstalledAppBundleName,
  getInstalledAppBundlePath,
  isStandardInstallationPath,
  resolveInstallationPath,
  resolveRequireAdmin,
} from './installation-path';

describe('installation path helpers', () => {
  it('treats the bundled app directories as standard installation targets', () => {
    expect(isStandardInstallationPath('~/Applications/Chromeless Apps')).toBe(true);
    expect(isStandardInstallationPath('/Applications/Chromeless Apps')).toBe(true);
    expect(isStandardInstallationPath('/Applications/Custom Apps')).toBe(false);
  });

  it('forces standard installation targets to skip admin escalation', () => {
    expect(resolveRequireAdmin('~/Applications/Chromeless Apps', 'true')).toBe('false');
    expect(resolveRequireAdmin('/Applications/Custom Apps', 'true')).toBe('true');
  });

  it('expands home-relative installation paths', () => {
    expect(resolveInstallationPath('~/Applications/Chromeless Apps', '/Users/alice')).toBe(
      path.join('/Users/alice', 'Applications', 'Chromeless Apps'),
    );
  });

  it('resolves a bare tilde to the home directory', () => {
    expect(resolveInstallationPath('~', '/Users/alice')).toBe('/Users/alice');
  });

  it('keeps absolute installation paths unchanged', () => {
    expect(resolveInstallationPath('/Applications/Chromeless Apps', '/Users/alice')).toBe(
      '/Applications/Chromeless Apps',
    );
  });

  it('uses the stable app id for bundle names', () => {
    expect(getInstalledAppBundleName('custom-mail')).toBe('custom-mail.app');
  });

  it.each([
    '',
    '.',
    '..',
    '../mail',
    'mail/other',
    'mail\\other',
  ])('rejects unsafe IDs (%s)', (id) => {
    expect(() => getInstalledAppBundleName(id)).toThrow('Invalid application ID');
  });

  it('resolves installed app bundle paths', () => {
    expect(
      getInstalledAppBundlePath({
        appId: 'mail',
        homePath: '/Users/alice',
        installationPath: '~/Applications/Chromeless Apps',
      }),
    ).toBe(path.join('/Users/alice', 'Applications', 'Chromeless Apps', 'mail.app'));
  });
});
