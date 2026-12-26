/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { buildLauncher } = require('./build-launcher.cjs');

test('Launch Services sends web links, ordinary launches and explicit automation options separately', {
  skip: process.platform !== 'darwin',
}, (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-handler-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const app = path.join(dir, 'Test Handler.app');
  const bin = path.join(app, 'Contents', 'MacOS');
  const log = path.join(dir, 'launches');
  fs.mkdirSync(bin, { recursive: true });
  buildLauncher(path.join(bin, 'chromeless-launcher'));
  fs.writeFileSync(
    path.join(bin, 'chromeless_root_app'),
    '#!/bin/sh\nprintf "%s\\n" "$*" >> "$(dirname "$0")/../../../launches"\n',
    { mode: 0o755 },
  );
  fs.writeFileSync(
    path.join(app, 'Contents/Info.plist'),
    `<?xml version="1.0"?>
<plist version="1.0"><dict>
  <key>CFBundleExecutable</key><string>chromeless-launcher</string>
  <key>CFBundleIdentifier</key><string>com.chromeless.test.${process.pid}</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSUIElement</key><true/>
  <key>CFBundleURLTypes</key><array><dict>
    <key>CFBundleTypeRole</key><string>Viewer</string>
    <key>CFBundleURLSchemes</key><array><string>http</string><string>https</string></array>
  </dict></array>
</dict></plist>`,
  );
  const open = (...args) =>
    execFileSync('/usr/bin/open', ['-gnW', '-a', app, ...args], { timeout: 10000 });
  open();
  assert.equal(fs.readFileSync(log, 'utf8'), '\n');
  open('--args', '--remote-debugging-port=0', '--restore-last-session');
  assert.equal(
    fs.readFileSync(log, 'utf8'),
    '\n--remote-debugging-port=0 --restore-last-session\n',
  );
  fs.truncateSync(log);
  const urls = ['https://example.com/docs?q=a%2Fb&n=1#part', 'http://example.org/work'];
  open(...urls);
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n').sort(), [...urls].sort());
  fs.truncateSync(log);
  open('--args', '--remote-debugging-port=0', urls[0], 'file:///tmp', 'https://user@example.org');
  assert.equal(fs.readFileSync(log, 'utf8'), urls[0] + '\n');
});
