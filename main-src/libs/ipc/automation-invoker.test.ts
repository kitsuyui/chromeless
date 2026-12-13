/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { expect, it, vi } from 'vitest';
import { createAutomationInvoker } from './automation-invoker';

it('only dispatches supported operations from the trusted window', () => {
  const sender = {};
  const controller = {
    sharedIds: vi.fn(),
    status: vi.fn(),
    setRestore: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    dispose: vi.fn(),
  };
  const getController = vi.fn(() => controller);
  const isTrustedFrame = vi.fn(() => true);
  const invoke = createAutomationInvoker(getController, () => sender, isTrustedFrame);
  const event = { sender } as unknown as Electron.IpcMainInvokeEvent;
  const selection = { id: 'mail', name: 'Mail' };
  expect(() => invoke({ sender: {} } as Electron.IpcMainInvokeEvent, 'start', selection)).toThrow(
    'Untrusted window',
  );
  isTrustedFrame.mockReturnValueOnce(false);
  expect(() => invoke(event, 'start', selection)).toThrow('Untrusted window');
  expect(() => invoke(event, 'anything', selection)).toThrow('Unsupported automation action');
  isTrustedFrame.mockReturnValueOnce(false);
  expect(() => invoke(event, 'shared-ids', selection)).toThrow('Untrusted window');
  expect(getController).not.toHaveBeenCalled();
  invoke(event, 'shared-ids', selection);
  expect(controller.sharedIds).toHaveBeenCalledOnce();
  invoke(event, 'set-restore', selection, true);
  expect(controller.setRestore).toHaveBeenCalledWith(selection, true);
  invoke(event, 'start', selection);
  expect(controller.start).toHaveBeenCalledWith(selection);
});
