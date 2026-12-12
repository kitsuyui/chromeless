/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import chromeIcon from '../assets/chrome.png';
import chromiumIcon from '../assets/chromium.png';

const engines = {
  chrome: {
    engineName: 'Google Chrome',
    iconPath: chromeIcon,
    downloadUrl: 'https://www.google.com/chrome/',
  },
  chromium: {
    engineName: 'Chromium',
    iconPath: chromiumIcon,
    downloadUrl: 'https://www.chromium.org/getting-involved/download-chromium',
  },
};

export default engines;
