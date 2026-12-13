/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { createAutomationController } from './automation-controller';

const fixture = (externalGateway = false) => {
  const homePath = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-automation-'));
  const installationPath = path.join(homePath, 'apps');
  const appPath = path.join(installationPath, 'mail.app');
  const launcher = path.join(appPath, 'Contents', 'MacOS', 'chromeless_root_app');
  fs.mkdirSync(path.dirname(launcher), { recursive: true });
  fs.writeFileSync(launcher, '.chromeless-restore-session');
  let gatewayAvailable = externalGateway;
  let restore = false;
  let shared = false;
  const cleanup = vi.fn(() => {
    gatewayAvailable = false;
  });
  const close = vi.fn();
  const api = {
    appMetadata: vi.fn((target: string) => {
      if (target !== appPath) throw new Error('Unexpected app');
      return { id: 'mail', name: 'Mail' };
    }),
    listApps: vi.fn(() => (shared ? ['mail'] : [])),
    appUrl: vi.fn(() => {
      if (!shared) throw new Error('Not shared');
      return 'secret-endpoint';
    }),
    assertGateway: vi.fn(async () => {
      if (!gatewayAvailable) throw new Error('Not running');
    }),
    discover: vi.fn(async () => ({})),
    openForCdp: vi.fn(async () => {
      shared = true;
      return 'secret-endpoint';
    }),
    revokeApp: vi.fn(() => {
      shared = false;
    }),
    serve: vi.fn(async () => {
      gatewayAvailable = true;
      return { server: { close }, cleanup };
    }),
    sessionRestoreEnabled: vi.fn(() => restore),
    setSessionRestore: vi.fn((_profiles: string, _id: string, enabled: boolean) => {
      restore = enabled;
    }),
  };
  const copyText = vi.fn();
  const controller = createAutomationController({
    api,
    homePath,
    getInstallationPath: () => installationPath,
    copyText,
  });
  return { homePath, appPath, api, copyText, controller, cleanup, close };
};

it('controls one app and copies its endpoint without returning the secret', async () => {
  const f = fixture();
  const selection = { id: 'mail', name: 'Mail' };
  try {
    expect(await f.controller.sharedIds()).toEqual([]);
    expect(f.api.listApps).not.toHaveBeenCalled();
    expect(f.api.serve).not.toHaveBeenCalled();
    expect(await f.controller.status(selection)).toEqual({
      restoreSession: false,
      shared: false,
      normalLaunchSupported: true,
    });
    expect(await f.controller.setRestore(selection, true)).toMatchObject({ restoreSession: true });
    const result = await f.controller.start(selection);
    expect(result).toMatchObject({ restoreSession: true, shared: true });
    expect(JSON.stringify(result)).not.toContain('secret-endpoint');
    expect(await f.controller.sharedIds()).toEqual(['mail']);
    expect(f.copyText).toHaveBeenCalledWith('secret-endpoint');
    expect(f.api.serve).toHaveBeenCalledOnce();
    await f.controller.start(selection);
    expect(f.api.openForCdp).toHaveBeenCalledOnce();
    expect(await f.controller.stop(selection)).toMatchObject({ shared: false });
    expect(await f.controller.sharedIds()).toEqual([]);
    f.controller.dispose();
    expect(f.cleanup).toHaveBeenCalledOnce();
    expect(f.close).toHaveBeenCalledOnce();
  } finally {
    fs.rmSync(f.homePath, { recursive: true, force: true });
  }
});

it('does not stop a gateway owned by another process', async () => {
  const f = fixture(true);
  try {
    await f.controller.start({ id: 'mail', name: 'Mail' });
    f.controller.dispose();
    expect(f.api.serve).not.toHaveBeenCalled();
    expect(f.cleanup).not.toHaveBeenCalled();
    expect(f.close).not.toHaveBeenCalled();
  } finally {
    fs.rmSync(f.homePath, { recursive: true, force: true });
  }
});

it('rejects paths and app identity mismatches before modifying settings', async () => {
  const f = fixture();
  try {
    await expect(f.controller.setRestore({ id: 'mail', name: '../Mail' }, true)).rejects.toThrow(
      'Invalid app selection',
    );
    await expect(f.controller.setRestore({ id: 'mail', name: 'Different' }, true)).rejects.toThrow(
      'does not match',
    );
    await expect(f.controller.status({ id: '../mail', name: 'Mail' })).rejects.toThrow(
      'Invalid app selection',
    );
    expect(f.api.setSessionRestore).not.toHaveBeenCalled();
  } finally {
    fs.rmSync(f.homePath, { recursive: true, force: true });
  }
});
