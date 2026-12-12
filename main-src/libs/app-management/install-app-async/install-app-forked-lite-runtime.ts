/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import path from 'node:path';
import { getInstalledAppBundleName, resolveInstallationPath } from '../installation-path';

type InstallRuntimeInput = {
  engine: string;
  homePath: string;
  installationPath: string;
  id: string;
  requireAdmin: string;
  url: string | null | undefined;
};

export const isStandardInstallationPath = (installationPath: string) =>
  installationPath === '~/Applications/Chromeless Apps' ||
  installationPath === '/Applications/Chromeless Apps';

export const resolveRequireAdmin = (installationPath: string, requireAdmin: string) =>
  isStandardInstallationPath(installationPath) ? 'false' : requireAdmin;

export const buildInstallRuntime = ({
  engine,
  homePath,
  installationPath,
  id,
  requireAdmin,
  url,
}: InstallRuntimeInput) => {
  const useTabs = !url || engine.endsWith('/tabs');
  const appFolderName = getInstalledAppBundleName(id);
  const allAppsPath = resolveInstallationPath(installationPath, homePath);
  const finalPath = path.join(allAppsPath, appFolderName);

  return {
    allAppsPath,
    appFolderName,
    finalPath,
    requireAdmin: resolveRequireAdmin(installationPath, requireAdmin),
    useTabs,
  };
};
