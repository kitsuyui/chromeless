/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import fs from 'node:fs';
import path from 'node:path';
import { getInstalledAppBundlePath, isAppId } from './installation-path';

type Gateway = { server: { close: () => void }; cleanup: () => void };
type CdpApi = {
  appMetadata: (appPath: string) => { id: string; name: string };
  listApps: (state: string) => string[];
  appUrl: (state: string, id: string) => string;
  assertGateway: (state: string) => Promise<void>;
  discover: (profiles: string, id: string) => Promise<unknown>;
  openForCdp: (appPath: string, config: { state: string; profiles: string }) => Promise<string>;
  revokeApp: (state: string, id: string) => void;
  serve: (config: { state: string; profiles: string }) => Promise<Gateway>;
  sessionRestoreEnabled: (profiles: string, id: string) => boolean;
  setSessionRestore: (profiles: string, id: string, enabled: boolean) => void;
};
type AppSelection = { id: string; name: string };
type Dependencies = {
  api: CdpApi;
  homePath: string;
  getInstallationPath: () => string;
  copyText: (value: string) => void;
};

export const createAutomationController = ({
  api,
  homePath,
  getInstallationPath,
  copyText,
}: Dependencies) => {
  const base = path.join(homePath, 'Library', 'Application Support', 'Chromeless');
  const config = { state: path.join(base, 'CDP'), profiles: path.join(base, 'ChromiumProfiles') };
  let ownedGateway: Gateway | null = null;
  let starting: Promise<void> | null = null;
  let disposed = false;

  const resolveApp = ({ id, name }: AppSelection) => {
    if (
      !isAppId(id) ||
      typeof name !== 'string' ||
      !name ||
      name === '.' ||
      name === '..' ||
      path.basename(name) !== name ||
      name.includes('\\') ||
      name.includes('\0')
    ) {
      throw new Error('Invalid app selection');
    }
    const appPath = getInstalledAppBundlePath({
      appId: id,
      homePath,
      installationPath: getInstallationPath(),
    });
    const metadata = api.appMetadata(appPath);
    if (metadata.id !== id || metadata.name !== name)
      throw new Error('The installed app does not match the selection');
    return { id, appPath };
  };

  const gatewayIsAvailable = async () => {
    try {
      await api.assertGateway(config.state);
      return true;
    } catch {
      return false;
    }
  };
  const ensureGateway = async () => {
    if (disposed) throw new Error('Chromeless is shutting down');
    if (starting) return starting;
    starting = (async () => {
      if (await gatewayIsAvailable()) return;
      ownedGateway = await api.serve(config);
      if (disposed) {
        ownedGateway.cleanup();
        ownedGateway.server.close();
        ownedGateway = null;
        throw new Error('Chromeless is shutting down');
      }
    })();
    try {
      await starting;
    } finally {
      starting = null;
    }
  };
  const isShared = async (id: string) => {
    if (!(await gatewayIsAvailable())) return false;
    try {
      api.appUrl(config.state, id);
      return true;
    } catch {
      return false;
    }
  };
  const hasLiveBrowser = async (id: string) => {
    try {
      await api.discover(config.profiles, id);
      return true;
    } catch {
      return false;
    }
  };
  const status = async (selection: AppSelection) => {
    const { id, appPath } = resolveApp(selection);
    const launcher = path.join(appPath, 'Contents', 'MacOS', 'chromeless_root_app');
    const normalLaunchSupported = fs
      .readFileSync(launcher, 'utf8')
      .includes('.chromeless-restore-session');
    return {
      restoreSession: api.sessionRestoreEnabled(config.profiles, id),
      shared: await isShared(id),
      normalLaunchSupported,
    };
  };
  return {
    status,
    // Only expose IDs to the library. A registered URL does not imply a connected client.
    sharedIds: async () => ((await gatewayIsAvailable()) ? api.listApps(config.state) : []),
    setRestore: async (selection: AppSelection, enabled: boolean) => {
      if (typeof enabled !== 'boolean') throw new Error('Invalid session restore setting');
      const { id } = resolveApp(selection);
      api.setSessionRestore(config.profiles, id, enabled);
      return status(selection);
    },
    start: async (selection: AppSelection) => {
      const { id, appPath } = resolveApp(selection);
      await ensureGateway();
      const endpoint =
        (await isShared(id)) && (await hasLiveBrowser(id))
          ? api.appUrl(config.state, id)
          : await api.openForCdp(appPath, config);
      copyText(endpoint);
      return status(selection);
    },
    stop: async (selection: AppSelection) => {
      const { id } = resolveApp(selection);
      api.revokeApp(config.state, id);
      return status(selection);
    },
    dispose: () => {
      disposed = true;
      if (!ownedGateway) return;
      ownedGateway.cleanup();
      ownedGateway.server.close();
      ownedGateway = null;
    },
  };
};
