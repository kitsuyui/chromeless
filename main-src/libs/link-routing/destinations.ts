/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isSupportedEngine } from '../../../src/constants/supported-engines';
import { minimalFlags } from '../app-management/install-app-async/install-app-forked-lite-helpers';
import { isAppId, resolveInstallationPath } from '../app-management/installation-path';
import { getInstalledAppPaths } from '../app-management/installed-app-reader';
import type { Choice } from './router';
import { parseLink } from './rules';

type Destination = Choice & { file: string; flags: string[]; standalone?: boolean };

// Never execute a launcher or a path supplied by app metadata.
function browser(home: string, name: string) {
  for (const root of [path.join(home, 'Applications'), '/Applications']) {
    const file = path.join(root, `${name}.app`, 'Contents', 'MacOS', name);
    if (!fs.existsSync(file)) continue;
    if (
      fs.realpathSync(file) !== path.join(fs.realpathSync(root), path.relative(root, file)) ||
      !fs.statSync(file).isFile()
    )
      return null;
    fs.accessSync(file, fs.constants.X_OK);
    return file;
  }
  return null;
}

function verifyProfile(home: string, id: string) {
  const profile = path.join(
    home,
    'Library',
    'Application Support',
    'Chromeless',
    'ChromiumProfiles',
    id,
  );
  const stat = fs.lstatSync(profile, { bigint: true });
  if (
    !stat.isDirectory() ||
    fs.realpathSync(profile) !== profile ||
    (process.getuid && stat.uid !== BigInt(process.getuid()))
  )
    return null;
  for (const child of ['Local State', 'Default']) {
    if (fs.lstatSync(path.join(profile, child), { throwIfNoEntry: false })?.isSymbolicLink())
      return null;
  }
  fs.accessSync(profile, fs.constants.W_OK | fs.constants.X_OK);
  return { profile, stat };
}

function profileFlags(profile: string, minimal: boolean) {
  const flags = ['--no-first-run', ...(minimal ? minimalFlags : []), `--user-data-dir=${profile}`];
  if (
    fs
      .lstatSync(path.join(profile, '.chromeless-restore-session'), { throwIfNoEntry: false })
      ?.isFile()
  )
    flags.push('--restore-last-session');
  return flags;
}

function readApp(root: string, entry: string) {
  const id = entry.slice(0, -4);
  if (!isAppId(id) || entry !== `${id}.app`) return null;
  const { appJsonPath } = getInstalledAppPaths(root, entry);
  if (!fs.lstatSync(appJsonPath).isFile() || fs.realpathSync(appJsonPath) !== appJsonPath)
    return null;
  const metadata = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  const { name, engine } = metadata;
  if (
    metadata.id !== id ||
    !isSupportedEngine(engine) ||
    typeof name !== 'string' ||
    !name.trim() ||
    /[/\\\p{Cc}\p{Bidi_Control}]/u.test(name)
  )
    return null;
  const plistPath = path.join(root, entry, 'Contents', 'Info.plist');
  if (!fs.lstatSync(plistPath).isFile()) return null;
  const plist = fs.readFileSync(plistPath, 'utf8');
  const bundleId = /<key>CFBundleIdentifier<\/key>\s*<string>([^<]+)<\/string>/.exec(plist)?.[1];
  if (bundleId !== `com.chromeless.${engine.split('/')[0]}.${id}`) return null;
  return metadata;
}

function installed(home: string, root: string, entry: string) {
  const metadata = readApp(root, entry);
  if (!metadata) return null;
  const { name, engine, id } = metadata;
  const verified = verifyProfile(home, id);
  if (!verified) return null;
  const { profile, stat } = verified;
  const file = browser(home, engine.startsWith('chrome') ? 'Google Chrome' : 'Chromium');
  if (!file) return null;
  const flags = profileFlags(profile, metadata.opts?.minimal === true);
  const standalone = Boolean(metadata.url) && !engine.endsWith('/tabs');
  // A freshly created profile with a reused app ID must require a new choice.
  const detail = [
    engine.startsWith('chrome') ? 'Chrome' : 'Chromium',
    standalone ? 'Standard' : 'Tabbed',
    id,
  ].join(' · ');
  return {
    name,
    detail,
    key: `app:${id}:${stat.dev}:${stat.ino}`,
    label: `${name} (${id})`,
    file,
    flags,
    standalone,
  };
}

export function destinations(homePath: string, installationPath: string) {
  const home = fs.realpathSync(homePath);
  const result: Destination[] = [];
  try {
    const file = browser(home, 'Google Chrome');
    if (file)
      result.push({
        key: 'chrome',
        label: 'Google Chrome (regular)',
        name: 'Google Chrome',
        detail: 'Regular browser',
        file,
        flags: [],
      });
  } catch {
    /* Chrome unavailable */
  }
  try {
    const root = fs.realpathSync(resolveInstallationPath(installationPath, home));
    for (const entry of fs.readdirSync(root)) {
      try {
        const app = installed(home, root, entry);
        if (app) result.push(app);
      } catch {
        /* Ignore damaged or disappearing apps. */
      }
    }
  } catch {
    /* No installation directory yet. */
  }
  return result;
}

export function deliver(target: Destination, raw: string) {
  if (!parseLink(raw)) throw new Error('Invalid link');
  return new Promise<void>((resolve, reject) => {
    const linkArgs = target.standalone ? [`--app=${raw}`] : ['--', raw];
    const child = spawn(target.file, [...target.flags, ...linkArgs], {
      detached: true,
      stdio: 'ignore',
      shell: false,
    });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}
