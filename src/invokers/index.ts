/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
export const getRelatedPathsAsync = (appObj) =>
  window.ipcRenderer.invoke('get-related-paths', appObj);

export type AutomationSelection = { id: string; name: string };
export type AutomationStatus = {
  restoreSession: boolean;
  shared: boolean;
  normalLaunchSupported: boolean;
};

export const getWebsiteIconUrlAsync = (url: string) =>
  window.ipcRenderer.invoke('get-website-icon-url', url) as Promise<string | null>;

export const getSharedAppIds = () =>
  window.ipcRenderer.invoke('app-automation', 'shared-ids') as Promise<string[]>;

export const appAutomation = (
  action: 'status' | 'set-restore' | 'start' | 'stop',
  selection: AutomationSelection,
  enabled?: boolean,
) =>
  window.ipcRenderer.invoke(
    'app-automation',
    action,
    selection,
    enabled,
  ) as Promise<AutomationStatus>;
