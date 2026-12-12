/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { rm } from 'node:fs/promises';
import path from 'node:path';
import sudo from '@vscode/sudo-prompt';
import parseArgs from '../../parse-args';
import { quoteShellArg } from '../../shell-quote';
import getRelatedPaths from '../get-related-paths';
import { resolveRequireAdmin } from '../installation-path';
import { readInstalledApp } from '../installed-app-reader';

const uninstall = async () => {
  const { engine, homePath, id, installationPath, username, chromelessUserDataPath, requireAdmin } =
    parseArgs([
      'engine',
      'homePath',
      'id',
      'installationPath',
      'username',
      'chromelessUserDataPath',
      'requireAdmin',
    ]);
  const [bundle, profile] = getRelatedPaths({
    appObj: { id, engine },
    installationPath,
    homePath,
    userDataPath: chromelessUserDataPath,
  });

  const installed = readInstalledApp(path.dirname(bundle.path), path.basename(bundle.path));
  if (installed?.id !== id || installed.engine !== engine) {
    throw new Error('The installed app changed or is missing. Refresh the app list and try again.');
  }

  if (resolveRequireAdmin(installationPath, requireAdmin) === 'true') {
    process.env.USER = username;
    await new Promise<void>((resolve, reject) => {
      sudo.exec(`/bin/rm -rf ${quoteShellArg(bundle.path)}`, { name: 'Chromeless' }, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  } else {
    await rm(bundle.path, { recursive: true, force: true });
  }
  if (profile) await rm(profile.path, { recursive: true, force: true });
};

uninstall().catch((error) => {
  process.exitCode = 1;
  process.send({ error: { name: error.name, message: error.message, stack: error.stack } });
});
