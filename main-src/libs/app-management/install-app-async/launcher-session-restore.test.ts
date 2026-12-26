/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { getExecFileContent } from './install-app-forked-lite-helpers';

it.each([
  { browser: 'Google Chrome', useTabs: false, minimal: true },
  { browser: 'Google Chrome', useTabs: true, minimal: false },
  { browser: 'Chromium', useTabs: false, minimal: false },
  { browser: 'Chromium', useTabs: true, minimal: true },
])('launches $browser with tabs=$useTabs and minimal=$minimal', ({ browser, useTabs, minimal }) => {
  const url = "https://mail.example/?label=Bob's&folder=inbox";
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-launcher-'));
  try {
    const bin = path.join(directory, 'bin');
    const profile = path.join(
      directory,
      'Library',
      'Application Support',
      'Chromeless',
      'ChromiumProfiles',
      'mail',
    );
    const launcher = path.join(directory, 'App.app', 'Contents', 'MacOS', 'chromeless_root_app');
    fs.mkdirSync(bin, { recursive: true });
    fs.mkdirSync(profile, { recursive: true });
    fs.mkdirSync(path.dirname(launcher), { recursive: true });
    fs.mkdirSync(path.join(directory, 'App.app', 'Contents', 'Resources'), { recursive: true });
    fs.writeFileSync(path.join(bin, 'open'), '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 });
    fs.writeFileSync(
      launcher,
      getExecFileContent({
        appFolderName: `${browser}.app`,
        minimal,
        id: 'mail',
        url,
        useTabs,
      }),
    );
    const run = (args: string[] = []) => {
      const result = spawnSync('sh', [launcher, ...args], {
        encoding: 'utf8',
        env: { ...process.env, HOME: directory, PATH: `${bin}:${process.env.PATH}` },
      });
      expect(result.status).toBe(0);
      return result.stdout.split('\n');
    };
    const external = "HTTPS://mail.example/a?x=$(echo)&y=';#top";
    expect(run([external]).slice(useTabs ? -3 : -2)).toEqual(
      useTabs ? ['--', external, ''] : [`--app=${external}`, ''],
    );
    expect(run([external])).not.toContain(useTabs ? url : `--app=${url}`);
    fs.symlinkSync(directory, path.join(profile, 'Default'));
    const rejected = spawnSync('sh', [launcher, external], {
      env: { ...process.env, HOME: directory, PATH: `${bin}:${process.env.PATH}` },
    });
    expect(rejected.status).toBe(1);
    expect(rejected.stdout.length).toBe(0);
    fs.unlinkSync(path.join(profile, 'Default'));
    const args = run(['--remote-debugging-port=0']);
    expect(args).toContain('--remote-debugging-port=0');
    expect(args).toContain(useTabs ? url : `--app=${url}`);
    expect(args).toContain(`--user-data-dir=${profile}`);
    expect(args).toContain(
      path.join(directory, 'App.app', 'Contents', 'Resources', `${browser}.app`),
    );
    expect(args.some((arg) => arg.startsWith('--load-extension'))).toBe(false);
    expect(args).not.toContain('--no-sandbox');
    expect(args).not.toContain('--test-type');
    expect(args.includes('--no-default-browser-check')).toBe(minimal);
    expect(args).toContain('--no-first-run');
    expect(args.filter((arg) => arg.startsWith('--disable-features='))).toEqual(
      minimal
        ? ['--disable-features=LensOverlay,LensStandalone,LensOverlayOmniboxEntryPoint,WhatsNew']
        : [],
    );
    expect(args).not.toContain('--restore-last-session');
    fs.writeFileSync(path.join(profile, '.chromeless-restore-session'), '');
    const firstRun = run();
    expect(firstRun.filter((item) => item === '--restore-last-session')).toHaveLength(1);
    expect(firstRun).toContain(useTabs ? url : `--app=${url}`);
    fs.writeFileSync(path.join(profile, 'Local State'), '{}');
    const restored = run();
    expect(restored).toContain('--restore-last-session');
    if (useTabs) expect(restored).not.toContain(url);
    else expect(restored).toContain(`--app=${url}`);
    expect(
      run(['--restore-last-session']).filter((item) => item === '--restore-last-session'),
    ).toHaveLength(1);
    fs.unlinkSync(path.join(profile, '.chromeless-restore-session'));
    expect(run()).not.toContain('--restore-last-session');
    expect(run()).toContain(useTabs ? url : `--app=${url}`);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
