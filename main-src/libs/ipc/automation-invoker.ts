/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import type { createAutomationController } from '../app-management/automation-controller';

type Controller = ReturnType<typeof createAutomationController>;
type Selection = { id: string; name: string };

export const createAutomationInvoker =
  (
    getController: () => Controller,
    getTrustedSender: () => unknown,
    isTrustedFrame: (event: Electron.IpcMainInvokeEvent) => boolean,
  ) =>
  (event: Electron.IpcMainInvokeEvent, action: string, selection: Selection, enabled?: boolean) => {
    const trusted = getTrustedSender();
    if (!trusted || trusted !== event.sender || !isTrustedFrame(event)) {
      throw new Error('Untrusted window');
    }
    if (!['status', 'set-restore', 'start', 'stop'].includes(action)) {
      throw new Error('Unsupported automation action');
    }
    const controller = getController();
    if (action === 'status') return controller.status(selection);
    if (action === 'set-restore') return controller.setRestore(selection, enabled);
    if (action === 'start') return controller.start(selection);
    return controller.stop(selection);
  };
