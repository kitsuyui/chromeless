/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { configureMinimalBrowser } from './minimal-browser-profile';

let profile: string;
let prefs: string;
let backup: string;
const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));

beforeEach(() => {
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-minimal-'));
  prefs = path.join(profile, 'Default', 'Preferences');
  backup = path.join(profile, '.chromeless-minimal-ui.json');
});
afterEach(() => {
  fs.rmSync(profile, { recursive: true, force: true });
});

it('leaves a fresh profile alone when disabled and restores browser defaults after use', () => {
  configureMinimalBrowser(profile, false);
  expect(fs.readdirSync(profile)).toEqual([]);
  configureMinimalBrowser(profile, true);
  expect(read(prefs)).toEqual({
    omnibox: { show_google_lens_shortcut: false, show_ai_mode_omnibox_button: false },
  });
  configureMinimalBrowser(profile, false);
  expect(read(prefs)).toEqual({});
  expect(fs.existsSync(backup)).toBe(false);
});

it('preserves the original shortcut values across updates and unrelated changes', () => {
  const original = { show_google_lens_shortcut: true, show_ai_mode_omnibox_button: false };
  fs.mkdirSync(path.dirname(prefs));
  fs.writeFileSync(prefs, JSON.stringify({ omnibox: { ...original, other: 42 }, theme: 'dark' }));
  configureMinimalBrowser(profile, true);
  configureMinimalBrowser(profile, true);
  expect(read(backup)).toEqual(original);
  expect(fs.statSync(backup).mode & 0o777).toBe(0o600);
  const current = read(prefs);
  expect(current.omnibox.show_google_lens_shortcut).toBe(false);
  expect(current.theme).toBe('dark');
  current.theme = 'light';
  current.omnibox.show_ai_mode_omnibox_button = true;
  fs.writeFileSync(prefs, JSON.stringify(current));
  configureMinimalBrowser(profile, false);
  expect(read(prefs)).toEqual({
    omnibox: { ...original, other: 42, show_ai_mode_omnibox_button: true },
    theme: 'light',
  });
});

it('keeps numeric preferences outside the safe integer range intact', () => {
  fs.mkdirSync(path.dirname(prefs));
  fs.writeFileSync(prefs, '{"other":9007199254740993}');
  configureMinimalBrowser(profile, true);
  expect(fs.readFileSync(prefs, 'utf8')).toContain('"other":9007199254740993');
});

it('refuses to overwrite preferences under a Chrome singleton lock', () => {
  configureMinimalBrowser(profile, true);
  const before = read(prefs);
  fs.symlinkSync('hostname-123', path.join(profile, 'SingletonLock'));
  expect(() => configureMinimalBrowser(profile, false)).toThrow('in use');
  expect(read(prefs)).toEqual(before);
  expect(fs.existsSync(backup)).toBe(true);
});

it('never replaces a corrupt or symlinked preferences file', () => {
  fs.mkdirSync(path.dirname(prefs));
  fs.writeFileSync(prefs, '{');
  expect(() => configureMinimalBrowser(profile, true)).toThrow();
  expect(fs.readFileSync(prefs, 'utf8')).toBe('{');
  const other = path.join(profile, 'other');
  fs.renameSync(prefs, other);
  fs.symlinkSync(other, prefs);
  expect(() => configureMinimalBrowser(profile, true)).toThrow('regular profile file');
  expect(fs.lstatSync(prefs).isSymbolicLink()).toBe(true);
  expect(fs.existsSync(backup)).toBe(false);
});
