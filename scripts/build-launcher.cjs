/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
const { execFileSync } = require('node:child_process');
const path = require('node:path');

// Bundle the helper once. Installing a site app must not require a compiler.
function buildLauncher(output) {
  execFileSync(
    '/usr/bin/xcrun',
    [
      'clang',
      '-fobjc-arc',
      '-Os',
      '-Wall',
      '-Werror',
      '-mmacosx-version-min=12.0',
      '-arch',
      'arm64',
      '-arch',
      'x86_64',
      '-framework',
      'AppKit',
      path.resolve(__dirname, '../native/launcher.m'),
      '-o',
      output,
    ],
    { stdio: 'inherit' },
  );
}
if (require.main === module && process.platform === 'darwin') {
  buildLauncher(path.resolve(__dirname, '../build/chromeless-launcher'));
}
module.exports = { buildLauncher };
