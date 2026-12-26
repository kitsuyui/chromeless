/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { expect, it } from 'vitest';
import { canSetGenericPreference, isTrustedMainFrame } from './preference-access';

it('restricts link configuration to the main window and its own page', () => {
  const page = 'file:///bundle/index.html';
  const frame = { url: page + '#preferences' };
  const sender = { mainFrame: frame } as unknown as Electron.WebContents;
  const event = { sender, senderFrame: frame } as unknown as Electron.IpcMainInvokeEvent;
  expect(isTrustedMainFrame(event, sender, page)).toBe(true);
  expect(isTrustedMainFrame(event, {} as Electron.WebContents, page)).toBe(false);
  expect(
    isTrustedMainFrame(
      { ...event, senderFrame: { ...frame } as Electron.WebFrameMain },
      sender,
      page,
    ),
  ).toBe(false);
  for (const url of [
    'https://example.com/bundle/index.html',
    page + '?unexpected',
    'file:///other',
    'invalid',
  ]) {
    frame.url = url;
    expect(isTrustedMainFrame(event, sender, page)).toBe(false);
  }
});

it('blocks generic preference writes to the rules and their nested fields', () => {
  for (const key of ['linkRules', 'linkRules.0.target', 'linkRules[0]', ['linkRules']])
    expect(canSetGenericPreference(key)).toBe(false);
  expect(canSetGenericPreference('themeSource')).toBe(true);
});
