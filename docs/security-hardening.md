# Security Hardening Plan

Each generated app launches Google Chrome or Chromium with its own profile. The browser
handles sign-in and session restore. The profile is separate from other Chromeless apps
but remains accessible to processes running as the same macOS user.

## Active Boundaries

| Boundary | Current behavior | What to verify |
| --- | --- | --- |
| Electron windows | Both windows in `main-src/libs/windows/main.ts` enable context isolation and disable Node integration. The main window enables web security in production. The menu bar window always enables it. | Check both launch modes when changing window options or preload scripts. |
| Preload bridge | `main-src/libs/windows/preload-shared.ts` exposes an allowlist of IPC channels and wrappers around selected `@electron/remote` methods. | Keep the allowlist narrow and move remaining remote calls to typed, feature-specific operations. |
| Site icons | `get-website-icon-url` checks the sender and top-level local page. It accepts HTTP and HTTPS URLs and returns the icon URL to the caller. | Test invalid URLs, failed lookups, and a dialog closing or switching profiles before a response arrives. |
| Playwright | `app-automation` checks the sender and top-level local page. The list receives shared app IDs. Per-app actions validate the installed app's ID and name. The main process copies the URL to the clipboard. | Keep sharing opt-in and loopback-only. Test that revoking a URL disconnects only that app's gateway clients. |

A Playwright URL can expose every signed-in tab in its profile. Other local software can
read the clipboard. Review the [gateway lifecycle](cdp.md#security-and-lifecycle) before
changing how Chromeless starts, shares, or stops a browser.

## Migration Order

1. Update this inventory when a launcher, preload script, or window option changes.
2. Replace one remote operation at a time with a typed preload method. Check the sending
   window and validate the arguments in the main process.
3. Remove unused channels once both windows use the new method.
4. Verify browser startup and opt-in session restore without modifying browser-managed
   session files.

## Verification

Use the smallest check that covers the changed boundary:

- `bun run lint` for formatting, import organization, and changed TypeScript files.
- `bun run typecheck` when preload, sender, listener, or Electron window contracts change.
- `bun run test` when a changed sender, listener, state transition, or helper function has unit
  coverage.
- `bun run dist-dev` before changing packaged Electron behavior or launcher behavior.
- Manual checks for app creation, sign-in, session restore, Playwright sharing, and the menu bar
  window when the relevant launcher or window boundary changes. Use test accounts only.

## Non-goals

- This plan does not change OAuth or Google sign-in behavior without a dedicated regression path.
- This plan does not change signing, notarization, publishing, or auto-update credentials.
