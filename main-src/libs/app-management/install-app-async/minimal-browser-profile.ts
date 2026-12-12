/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import fs from 'node:fs';
import path from 'node:path';

const shortcuts = ['show_google_lens_shortcut', 'show_ai_mode_omnibox_button'] as const;
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const readSettings = (file: string) => {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile()) throw new Error('Expected a regular profile file.');
  // Preserve numeric settings that would lose precision on a JSON round trip.
  const data = JSON.parse(
    fs.readFileSync(file, 'utf8'),
    (_key, value, context?: { source: string }) => {
      if (typeof value !== 'number' || !context || JSON.stringify(value) === context.source)
        return value;
      return (JSON as JSON & { rawJSON: (source: string) => unknown }).rawJSON(context.source);
    },
  );
  if (!isObject(data)) throw new Error('Invalid browser settings.');
  return data;
};

const writeSettings = (file: string, data: Record<string, unknown>) => {
  const tmp = fs.mkdtempSync(path.join(path.dirname(file), '.chromeless-ui-'));
  try {
    const staged = path.join(tmp, 'settings');
    fs.writeFileSync(staged, JSON.stringify(data), { mode: 0o600, flag: 'wx' });
    fs.renameSync(staged, file);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
};

const shortcutValues = (source: Record<string, unknown>) => {
  const values: Record<string, boolean> = {};
  for (const key of shortcuts) {
    const value = source[key];
    if (value === undefined) continue;
    if (typeof value !== 'boolean') throw new Error('Invalid shortcut setting.');
    values[key] = value;
  }
  return values;
};

const setShortcuts = (
  omnibox: Record<string, unknown>,
  restore: Record<string, boolean> | null,
) => {
  let changed = false;
  for (const key of shortcuts) {
    // Respect manual changes made in Chrome while minimal UI was enabled.
    if (restore && omnibox[key] !== false) continue;
    const target = restore ? restore[key] : false;
    if (target === omnibox[key]) continue;
    if (target === undefined) delete omnibox[key];
    else omnibox[key] = target;
    changed = true;
  }
  return changed;
};

const readDefaultProfile = (profile: string) => {
  const directory = path.join(profile, 'Default');
  fs.mkdirSync(directory, { recursive: true });
  if (!fs.lstatSync(directory).isDirectory()) throw new Error('Invalid browser profile.');
  const file = path.join(directory, 'Preferences');
  const prefs = readSettings(file) ?? {};
  const omnibox = prefs.omnibox ?? {};
  if (!isObject(omnibox)) throw new Error('Invalid address bar settings.');
  return { file, prefs, omnibox };
};

// Remember only the two settings we change. A missing key means Chrome's own default.
export const configureMinimalBrowser = (profile: string, enabled: boolean) => {
  if (!fs.lstatSync(profile).isDirectory()) throw new Error('Invalid app profile.');
  const backup = path.join(profile, '.chromeless-minimal-ui.json');
  const previous = readSettings(backup);
  if (!enabled && !previous) return;

  const { file, prefs, omnibox } = readDefaultProfile(profile);
  const original = shortcutValues(omnibox);
  const changed = setShortcuts(omnibox, enabled ? null : shortcutValues(previous));
  if (changed && fs.lstatSync(path.join(profile, 'SingletonLock'), { throwIfNoEntry: false })) {
    throw new Error('Application is in use.');
  }
  if (!previous) writeSettings(backup, original);
  if (changed) {
    prefs.omnibox = Object.keys(omnibox).length ? omnibox : undefined;
    writeSettings(file, prefs);
  }
  if (!enabled) fs.unlinkSync(backup);
};
