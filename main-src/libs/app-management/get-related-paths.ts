/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import path from 'node:path';
import { isSupportedEngine } from '../../../src/constants/supported-engines';
import { getInstalledAppBundlePath } from './installation-path';

type AppPathsInput = {
  appObj: { id: string; engine: string };
  installationPath: string;
  homePath: string;
  userDataPath: string;
};

const getRelatedPaths = ({
  appObj: { id, engine },
  installationPath,
  homePath,
  userDataPath,
}: AppPathsInput) => {
  const bundle = getInstalledAppBundlePath({ appId: id, homePath, installationPath });
  const paths = [{ path: bundle, type: 'app' }];
  // Never guess which profile belongs to an unsupported browser.
  if (isSupportedEngine(engine)) {
    paths.push({ path: path.join(userDataPath, 'ChromiumProfiles', id), type: 'data' });
  }
  return paths;
};

export default getRelatedPaths;
