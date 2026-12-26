/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
const path = require('path');
const { defineConfig } = require('tsdown');

// Sandboxed Electron preloads cannot require sibling chunks. Build each one separately.
module.exports = defineConfig(
  ['main', 'menubar', 'picker'].map((mode) => ({
    entry: {
      [`preload-${mode}`]: path.join(
        __dirname,
        'main-src',
        'libs',
        'windows',
        `preload-${mode}.ts`,
      ),
    },
    platform: 'node',
    target: 'node24',
    format: 'cjs',
    outExtensions: () => ({ js: '.js' }),
    outDir: 'build',
    clean: false,
    sourcemap: true,
    outputOptions: { codeSplitting: false },
    deps: { neverBundle: ['electron'] },
    checks: { legacyCjs: false },
  })),
);
