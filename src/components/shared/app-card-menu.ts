/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { INSTALLED, INSTALLING } from '../../constants/app-statuses';
import { isSupportedEngine } from '../../constants/supported-engines';
import type { getRelatedPathsAsync } from '../../invokers';
import type {
  requestCancelInstallApp,
  requestCancelUpdateApp,
  requestOpenInBrowser,
  requestUninstallApp,
} from '../../senders';

type AppCardMenuInput = {
  cancelable: boolean;
  combinedOpts: Record<string, unknown>;
  engine: string | null;
  engineName: string;
  icon: string;
  id: string;
  isOutdated: boolean;
  name: string;
  onOpenDialogCreateCustomApp: (form: Record<string, unknown>) => void;
  onOpenDialogEditApp: (form: Record<string, unknown>) => void;
  onUpdateApp: (id: string) => void;
  showItemInFolder: (path: string) => void;
  status: string | null;
  url: string | null;
  version: string | null;
};

type AppCardMenuDependencies = {
  getRelatedPathsAsync: typeof getRelatedPathsAsync;
  requestCancelInstallApp: typeof requestCancelInstallApp;
  requestCancelUpdateApp: typeof requestCancelUpdateApp;
  requestOpenInBrowser: typeof requestOpenInBrowser;
  requestUninstallApp: typeof requestUninstallApp;
};

type MenuItem = {
  click?: () => void | Promise<void>;
  enabled?: boolean;
  label?: string;
  type?: 'separator';
  visible?: boolean;
};

export const createAppCardMenuTemplate = (
  input: AppCardMenuInput,
  dependencies: AppCardMenuDependencies,
) => {
  const {
    cancelable,
    combinedOpts,
    engine,
    engineName,
    icon,
    id,
    isOutdated,
    name,
    onOpenDialogCreateCustomApp,
    onOpenDialogEditApp,
    onUpdateApp,
    showItemInFolder,
    status,
    url,
    version,
  } = input;

  const supported = isSupportedEngine(engine);
  const template: MenuItem[] = [
    {
      label: version ? 'Cancel Update' : 'Cancel Installation',
      visible: status === INSTALLING && cancelable,
      click: () => {
        if (version) {
          dependencies.requestCancelUpdateApp(id);
          return;
        }
        dependencies.requestCancelInstallApp(id);
      },
    },
    {
      label: 'Edit',
      visible: status === INSTALLED && supported,
      click: () =>
        onOpenDialogEditApp({
          engine,
          id,
          name,
          url,
          urlDisabled: Boolean(!url),
          icon,
          opts: combinedOpts,
        }),
    },
    {
      label: 'Clone',
      click: () =>
        onOpenDialogCreateCustomApp({
          name: `${name} 2`,
          url,
          urlDisabled: Boolean(!url),
          icon,
        }),
    },
    {
      label: isOutdated ? 'Update' : 'Reinstall (Repair)',
      visible: status === INSTALLED && supported,
      click: () => onUpdateApp(id),
    },
    {
      type: 'separator',
    },
    {
      label: 'Show App in Finder',
      visible: status === INSTALLED,
      click: async () => {
        const relatedPaths = await dependencies.getRelatedPathsAsync({ id, name, engine });
        showItemInFolder(relatedPaths[0].path);
      },
    },
    {
      label: 'Show Data Directory in Finder',
      visible: status === INSTALLED && supported,
      click: async () => {
        const relatedPaths = await dependencies.getRelatedPathsAsync({ id, name, engine });
        if (relatedPaths[1]) showItemInFolder(relatedPaths[1].path);
      },
    },
    {
      type: 'separator',
    },
    {
      label: "What's New",
      click: () =>
        void dependencies.requestOpenInBrowser(
          'https://github.com/kitsuyui/chromeless/releases?utm_source=chromeless_app',
        ),
      visible: Boolean(engine && version),
    },
    {
      label: supported
        ? `Powered by ${engineName} (script v${version})`
        : 'Clone to use Google Chrome or Chromium',
      enabled: false,
      visible: Boolean(engine && version),
    },
    { type: 'separator' },
    {
      label: 'Uninstall',
      visible: status === INSTALLED,
      click: () => dependencies.requestUninstallApp(engine, id, name),
    },
  ];

  // Electron keeps separators visible even when a hidden section surrounds them.
  const visible = template.filter((item) => item.visible !== false);
  return visible.filter(
    (item, index) =>
      item.type !== 'separator' ||
      (index > 0 && index < visible.length - 1 && visible[index + 1].type !== 'separator'),
  );
};
