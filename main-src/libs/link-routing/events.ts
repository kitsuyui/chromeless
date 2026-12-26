/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import type { createRouter } from './router';

export function registerLinkEvents(
  app: Electron.App,
  router: ReturnType<typeof createRouter>,
  argv: string[],
) {
  // Launch Services may send the initial Apple event before ready.
  app.on('open-url', (event, raw) => {
    event.preventDefault();
    void router.receive(raw);
  });
  if (app.isPackaged) {
    for (const arg of argv.slice(1)) void router.receive(arg);
  }
  app.on('will-quit', () => router.stop());

  app.on('second-instance', (_event, args) => {
    for (const arg of args.slice(1)) void router.receive(arg);
  });
}
