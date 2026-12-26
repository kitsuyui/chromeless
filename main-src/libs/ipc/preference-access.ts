/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
export function isTrustedMainFrame(
  event: Electron.IpcMainInvokeEvent,
  sender: Electron.WebContents | undefined,
  reactPath: string,
) {
  if (!sender || event.sender !== sender) return false;
  try {
    if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return false;
    const actual = new URL(event.senderFrame.url);
    const expected = new URL(reactPath);
    return (
      actual.protocol === expected.protocol &&
      actual.host === expected.host &&
      actual.pathname === expected.pathname &&
      actual.search === expected.search
    );
  } catch {
    return false;
  }
}

export function canSetGenericPreference(name: unknown) {
  return typeof name === 'string' && /^[a-zA-Z]+$/.test(name) && name !== 'linkRules';
}
