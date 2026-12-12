/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { isSupportedEngine } from '../../../../src/constants/supported-engines';

const path = require('path');

const browserMap = {
  chrome: {
    name: 'Google Chrome',
    appDirName: 'Google Chrome.app',
    userDataDir: path.join('Google', 'Chrome'),
    execFile: 'Google Chrome',
  },
  chromium: {
    name: 'Chromium',
    appDirName: 'Chromium.app',
    userDataDir: 'Chromium',
    execFile: 'Chromium',
  },
};

const getEngineInfo = (engine: string) => {
  if (!isSupportedEngine(engine)) return null;
  return browserMap[engine.split('/')[0]];
};

module.exports = getEngineInfo;
