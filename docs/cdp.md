# Playwright handoff for Google Chrome and Chromium

Chromeless can share a Google Chrome or Chromium app with Playwright. You and
Playwright use the same browser, pages, cookies, and storage. The local CDP gateway gives each app
a named path on one loopback port. It does not depend on a DNS configuration or an external proxy.
Each Chrome process still uses its own automatically assigned internal debugging port.

## Using the Chromeless window

In **All apps**, select **Playwright** beside the Chrome or Chromium app you want to
share. Check the profile name and site before continuing. Opening this dialog by itself does
not enable sharing.

**Shared** means the gateway has a URL for that profile. It does not tell you whether
a client is connected. Select **Shared** to manage the URL. The list refreshes when
Chromeless regains focus, when you choose **Refresh**, and while the window is active.

- Turn on **Restore session after closing** to let the browser restore session cookies.
  Chromeless saves this setting immediately. Quit and reopen the app for it to take effect.
- Select **Open for Playwright & copy URL** to open the app with CDP enabled and copy its endpoint.
  If the app is already running without CDP, quit it first. Sign in yourself, then pass the URL
  to a trusted client using [`chromium.connectOverCDP()`](#connecting-playwright).
  **Open & copy URL** copies the URL again and opens the app if needed.
- Select **Stop sharing** to revoke that app's endpoint and disconnect active gateway
  connections. The app stays open. Quit it fully to stop Chrome's own debugging listener.

Chromeless starts a local gateway if one is not already running. A gateway started by Chromeless
stops when Chromeless quits. An existing CLI gateway keeps running. Session restore uses
the same per-app setting as the CLI. If Chromeless prompts you to update the launcher,
choose **Update** beside the app before relying on ordinary macOS app launches.

## Command-line interface

The CLI requires Node.js 24.11.1 or later. You can use it with a gateway that Chromeless
already started, or run the gateway in the foreground with `serve`. A packaged app includes
the CLI at
`Chromeless.app/Contents/Resources/chromeless-cdp.cjs`. The examples below use the source path.

## Keeping a session after the browser exits

Session cookies can disappear when you restart an app. Session restore is independent of
[Minimal browser UI](../README.md#minimal-browser-ui). To enable restore for one app, run this
command once. Use **⋮ → Show App in Finder** to find the actual bundle path
for the examples below.

```sh
node scripts/chromeless-cdp.cjs session-restore enable "$HOME/Applications/Chromeless Apps/custom-00000000-0000-4000-8000-000000000000.app"
```

The setting is per app and is off by default. It takes effect the next time that app is started;
fully quit the app before reopening it. The `open` command below then starts it with Chromium's
`--restore-last-session` flag. Run `open` again after quitting the app to restore its session and
reconnect Playwright. Normal app launches also respect this setting if the app was created or
updated with a Chromeless version that includes this feature. Older generated launchers do not:
use the CDP `open` command until the app has been updated. Starting an older launcher without the
restore flag can discard its session cookies before the next CDP connection.

In Tabbed mode, the first launch opens the configured site. With session restore on,
later launches let the browser reopen its tabs without appending another copy of the site.
Standard mode always opens the configured app window.

Check or turn off the setting with `session-restore status <app.app>` or
`session-restore disable <app.app>`. Disabling takes effect on the next browser launch and does not
log out of the running app or immediately delete cookies. Session restoration can retain cookies
and reopen browsing state across browser restarts. Enable it only for an app and device where that
is desired; sign out in the service when the session should be invalidated. Chromium retains the
state in the app's own profile; the gateway does not export cookies to a separate file.

Session restore cannot override server-side expiration, logout, or authentication checks. Some
sites may still require sign-in, and an intervening launch without session restore can discard the
session. We verified session restore after a clean shutdown in Google Chrome. Browser crashes,
operating system restarts, and site-specific sign-in rules can affect the result.

## Connecting Playwright

If you copied a URL from **All apps**, skip to step 3. To start from the command line,
use the following steps.

1. If no gateway is running, start one in a terminal and leave it running.

   ```sh
   node scripts/chromeless-cdp.cjs serve
   ```

   The gateway chooses a free port and listens only on `127.0.0.1`. To request a specific port, use
   `serve 4401`, for example. A port already in use causes an error; it is never taken over.

2. Fully quit the Chromeless app you want to automate, then explicitly open it with CDP enabled:

   ```sh
   node scripts/chromeless-cdp.cjs open "$HOME/Applications/Chromeless Apps/custom-00000000-0000-4000-8000-000000000000.app"
   ```

   The command prints that app's Playwright endpoint. The generated launcher must forward command
   line arguments, as launchers created by the current version do. If an existing app was generated
   by an older version, update the app in Chromeless before retrying. If the app is already running
   without debugging, quit it completely and retry. Chromeless does not stop an existing browser.

3. After signing in, provide the URL to the client process in `CHROMELESS_CDP_URL`.
   In a Node.js project with Playwright installed, use the existing context and page.

   ```js
   const { chromium } = require('playwright');

   const browser = await chromium.connectOverCDP(process.env.CHROMELESS_CDP_URL);
   const context = browser.contexts()[0];
   const page = context.pages()[0];
   console.log(await page.title());
   await browser.close(); // Disconnect this client and leave the app running.
   ```

   Select the intended page by URL when the app has multiple pages. Do not use `browser.newContext()`
   for the handoff: it creates an isolated context with different cookies. `connectOverCDP` is a
   Chromium-only connection and does not offer all guarantees of Playwright's native protocol.

Open more apps in the same way. Each app gets a separate secret URL on the same gateway
port. To switch accounts, connect to the URL for the other app. Use the ID from `list`
in place of `<app-id>` below.

```sh
node scripts/chromeless-cdp.cjs list
node scripts/chromeless-cdp.cjs url <app-id>
node scripts/chromeless-cdp.cjs disable <app-id>
```

`list` prints IDs without printing their secrets. `url` prints the secret endpoint for an enabled
app. `disable` revokes the app's URL and disconnects its active gateway connections; it does not
close the app or turn off Chrome's debugging listener. Fully quit the app to stop that listener.
A later `open` or `enable` generates a new secret. Restarting the gateway removes all prior grants;
start and enable apps again. Stopping the gateway disconnects clients without closing the apps.

For a Chrome or Chromium app already started with `--remote-debugging-port=0`, `enable <app-id>` registers
its current endpoint without relaunching. The command verifies that the live browser's reported
endpoint matches the app's `DevToolsActivePort` file. The gateway reads that file again for each
connection, so an app restarted with a different port can retain its grant while the gateway is
running. A stale or unavailable endpoint produces an error until the app is running again.

## Security and lifecycle

An endpoint URL grants control of the logged-in app, including access to its cookies and pages.
Treat it like a password: do not put it in source control, logs, issue reports, shell history, or
shared environment files. Registration files and gateway state live in the user-owned private
`~/Library/Application Support/Chromeless/CDP` directory. Different apps receive different random
secrets. The gateway rejects browser-originated requests and does not enable CORS or relax Chrome's
origin checks. It is still a local development interface, not a multi-user authorization system:
other processes running as the same user can read the state or connect directly to Chrome's separate
loopback debugging port. Only enable apps and clients you trust.

The gateway uses an exclusive lock. A normal Ctrl-C removes its lock and state. If the gateway is
terminated abruptly, inspect `gateway.lock` for its PID and verify that the gateway process is no
longer running before removing that lock and restarting. Do not remove a live gateway's lock.
