/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import path from 'node:path';

export const resolveInstallationPath = (installationPath: string, homePath: string) => {
  if (installationPath === '~') return homePath;
  if (installationPath.startsWith('~/')) {
    return path.join(homePath, installationPath.slice(2));
  }
  return installationPath;
};

export const isAppId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value);

export const getInstalledAppBundleName = (appId: string) => {
  if (!isAppId(appId)) throw new Error('Invalid application ID.');
  return `${appId}.app`;
};

export const getInstalledAppBundlePath = ({
  appId,
  homePath,
  installationPath,
}: {
  appId: string;
  homePath: string;
  installationPath: string;
}) =>
  path.join(resolveInstallationPath(installationPath, homePath), getInstalledAppBundleName(appId));

export const isStandardInstallationPath = (installationPath: string) =>
  installationPath === '~/Applications/Chromeless Apps' ||
  installationPath === '/Applications/Chromeless Apps';

export const resolveRequireAdmin = (installationPath: string, requireAdmin: string) =>
  isStandardInstallationPath(installationPath) ? 'false' : requireAdmin;
