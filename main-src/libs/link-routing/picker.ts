/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import path from 'node:path';
import { BrowserWindow } from 'electron';
import type { Choice } from './router';

// The picker gets display strings and returns an index. The URL and launch
// parameters stay in the main process, including during a manual selection.
export function chooseLink(raw: string, choices: Choice[], unavailable: boolean) {
  const url = new URL(raw);
  const picker = new BrowserWindow({
    title: 'Open link',
    titleBarStyle: 'hiddenInset',
    show: false,
    width: 438,
    height: 243 + Math.min(5, choices.length) * 58,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload-picker.js'),
    },
  });
  const contents = picker.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event) => event.preventDefault());
  return new Promise<string | undefined>((resolve, reject) => {
    picker.once('closed', () => resolve(undefined));
    contents.once('render-process-gone', () => picker.destroy());
    contents.ipc.once('choose-link', (event, index) => {
      if (event.senderFrame !== contents.mainFrame) return;
      if (Number.isInteger(index)) resolve(choices[index]?.key);
      picker.destroy();
    });
    picker
      .loadFile(path.join(__dirname, 'picker.html'))
      .then(() => {
        if (picker.isDestroyed()) return;
        contents.send('link-options', {
          host: url.host,
          path: url.pathname,
          unavailable,
          choices: choices.map(({ name, label, detail }) => ({ name: name ?? label, detail })),
        });
        picker.show();
        picker.focus();
      })
      .catch((error) => {
        if (!picker.isDestroyed()) {
          reject(error);
          picker.destroy();
        }
      });
  });
}
