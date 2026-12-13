/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import getWebsiteIconUrlAsync from '../network/get-website-icon-url-async';

const { ipcMain, app, clipboard } = require('electron');
const path = require('node:path');

const getRelatedPathsModule = require('../app-management/get-related-paths');
const getRelatedPaths = getRelatedPathsModule.default || getRelatedPathsModule;
const { getPreference } = require('../preferences');
const { createAutomationController } = require('../app-management/automation-controller');
const mainWindow = require('../windows/main');
const { createAutomationInvoker } = require('./automation-invoker');
const { REACT_PATH } = require('../constants/paths');

const loadInvokers = () => {
  let automation: ReturnType<typeof createAutomationController> | null = null;
  const getAutomation = () => {
    if (automation) return automation;
    const scriptPath = app.isPackaged
      ? path.join(process.resourcesPath, 'chromeless-cdp.cjs')
      : path.join(app.getAppPath(), 'scripts', 'chromeless-cdp.cjs');
    automation = createAutomationController({
      api: require(scriptPath),
      homePath: app.getPath('home'),
      getInstallationPath: () => getPreference('installationPath'),
      copyText: (value: string) => clipboard.writeText(value),
    });
    return automation;
  };
  app.on('before-quit', () => automation?.dispose());

  const isTrustedFrame = (event: Electron.IpcMainInvokeEvent) => {
    try {
      if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return false;
      const actual = new URL(event.senderFrame.url);
      const expected = new URL(REACT_PATH);
      return (
        actual.protocol === expected.protocol &&
        actual.host === expected.host &&
        actual.pathname === expected.pathname &&
        actual.search === expected.search
      );
    } catch {
      return false;
    }
  };

  ipcMain.handle(
    'get-website-icon-url',
    async (event: Electron.IpcMainInvokeEvent, url: string) => {
      if (event.sender !== mainWindow.get()?.webContents || !isTrustedFrame(event)) {
        throw new Error('Untrusted window');
      }
      if (typeof url !== 'string' || !/^https?:$/i.test(new URL(url).protocol)) {
        throw new Error('Invalid site URL');
      }
      const icon = await getWebsiteIconUrlAsync(url);
      return icon && /^https?:$/i.test(new URL(icon).protocol) ? icon : null;
    },
  );

  ipcMain.handle(
    'app-automation',
    createAutomationInvoker(getAutomation, () => mainWindow.get()?.webContents, isTrustedFrame),
  );

  ipcMain.handle('get-related-paths', (e, appObj) => {
    const relatedPaths = getRelatedPaths({
      appObj,
      installationPath: getPreference('installationPath'),
      homePath: app.getPath('home'),
      userDataPath: app.getPath('userData'),
    });
    return Promise.resolve(relatedPaths);
  });
};

module.exports.load = loadInvokers;
