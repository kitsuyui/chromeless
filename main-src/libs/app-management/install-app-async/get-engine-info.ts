/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { isSupportedEngine } from '../../../../src/constants/supported-engines';

const getEngineInfo = (engine: string) => {
  if (!isSupportedEngine(engine)) return null;
  const name = engine.split('/')[0] === 'chrome' ? 'Google Chrome' : 'Chromium';
  return { name, appDirName: `${name}.app` };
};

module.exports = getEngineInfo;
