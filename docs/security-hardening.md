# Security Hardening Plan

Generated apps launch Chrome or Chromium directly with an isolated profile. Chromeless
does not install a helper extension, rewrite requests to Google Accounts, or copy native
messaging host registrations from the user's regular browser. The browser handles sign-in,
windows and session restore. Rebuild existing apps with **Update** to replace older launchers.

## Active Boundaries

| Boundary | Current surface | Risk | Hardening target |
| --- | --- | --- | --- |
| Main renderer window | `main-src/libs/windows/main.ts` creates the main window with `enableRemoteModule: true`, `contextIsolation: false`, and `nodeIntegration: true`. | Renderer compromise gets a larger Electron and Node.js surface than needed for normal UI actions. | Move renderer calls to a typed preload bridge, then switch to `contextIsolation: true` and `nodeIntegration: false`. |
| Menubar renderer window | `main-src/libs/windows/main.ts` creates the menubar window with the same risky `webPreferences`. | The menubar path can drift from the main window if it is hardened separately without a shared contract. | Share the same preload contract as the main window, then harden both window types with the same defaults. |
| Preload bridge | `main-src/libs/windows/preload-shared.ts` exposes `ipcRenderer` and `remote` globally. | A broad bridge makes it hard to review which renderer actions can reach the main process. | Replace global passthroughs with named, typed operations that match existing sender and listener channels. |
| App automation | The edit dialog can configure session restore and start or stop CDP sharing through `app-automation`. The main process checks the window and its top-level local page, and matches the selected ID and name to an installed Chromium app; endpoints are copied to the clipboard rather than returned to the renderer. | CDP grants access to signed-in pages, and the clipboard remains accessible to local software. | Keep gateway access opt-in, loopback-only and per app; revoke sharing on request and test the sender, app selection and gateway ownership boundaries. |

## Migration Order

1. Keep this boundary inventory current when a launcher, preload script, or `BrowserWindow`
   option changes.
2. Add a narrow renderer-to-main contract for one feature area at a time, starting with existing
   sender and listener channels.
3. Remove direct renderer use of `remote` and unrestricted `ipcRenderer` for that feature area.
4. Switch the main window and menubar window to the hardened `webPreferences` only after the renderer
   route is covered by the preload contract.
5. Verify browser startup and opt-in session restore without relying on extensions or
   modifying browser-managed session files.

## Verification

Use the smallest check that covers the changed boundary:

- `bun run lint` for formatting, import organization, and changed TypeScript files.
- `bun run typecheck` when preload, sender, listener, or Electron window contracts change.
- `bun run test` when a changed sender, listener, state transition, or helper function has unit
  coverage.
- `bun run dist-dev` before changing packaged Electron behavior or launcher behavior.
- Manual smoke testing for Google sign-in, browser instance restore, app creation, and the menubar
  window whenever the relevant launcher or window boundary changes.

## Non-goals

- This plan does not change OAuth or Google sign-in behavior without a dedicated regression path.
- This plan does not change signing, notarization, publishing, or auto-update credentials.
