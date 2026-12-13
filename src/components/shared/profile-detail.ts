/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { isSupportedEngine } from '../../constants/supported-engines';
import getEngineName from '../../helpers/get-engine-name';

export const profileDetail = (engine: string | null, url?: string | null) => {
  if (!isSupportedEngine(engine)) return 'Legacy app · Clone for a new profile';
  const browser = getEngineName(engine.split('/')[0]);
  if (!url) return `${browser} · Browser with tabs`;
  // Keep credentials, paths and query parameters out of the library and handoff dialog.
  const host = URL.canParse(url) ? new URL(url).host : '';
  const mode = engine.endsWith('/tabs') ? 'Tabbed' : 'Standard';
  return [host, browser, mode].filter(Boolean).join(' · ');
};
