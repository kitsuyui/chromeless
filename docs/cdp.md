# Playwright handoff for Google Chrome and Chromium

Chromeless can share a Google Chrome or Chromium app with Playwright. You and
Playwright use the same browser, pages, cookies, and storage. The local CDP gateway gives each app
a named path on one loopback port. It does not depend on a DNS configuration or an external proxy.
Each Chrome process still uses its own automatically assigned internal debugging port.

## Using the Chromeless window

For an installed Chrome or Chromium app, open its **More Options** menu and select **Edit**. In the
**Automation** section:

- Turn on **Restore session after closing** to preserve session cookies on subsequent app launches.
  This setting is saved immediately; close and reopen the app for it to take effect.
- Select **Open for Playwright & Copy URL** to open the app with CDP enabled and copy its endpoint.
  Pass the copied URL to `chromium.connectOverCDP()`. If the app is already running without CDP,
  quit it first. The copied URL grants access to the app's signed-in session.
- Select **Stop Sharing** to revoke that app's endpoint and disconnect active gateway
  connections. This does not close the app or disable Chrome's own debugging listener; fully quit
  the app to stop that listener.

Chromeless starts a local gateway if one is not already running. A gateway started by Chromeless
stops when Chromeless quits; an already running CLI gateway is left running. Session restore uses
the same per-app setting as the CLI. For older installed launchers, use **Open for Playwright** or
choose **Update** on the app card before relying on ordinary macOS app launches.

## Command-line interface

The gateway is opt-in, runs in the foreground, and does not start with Chromeless. It requires
Node.js 24.11.1 or later. From a source checkout use `node scripts/chromeless-cdp.cjs`; an app built
with the distribution configuration includes the same script at
`Chromeless.app/Contents/Resources/chromeless-cdp.cjs`. The examples below use the source path.

## Keeping a session after the browser exits

Session cookies can disappear when you restart an app. Session restore is independent of
[Minimal browser UI](../README.md#minimal-browser-ui). To enable restore for one app, run this
command once. Use **More Options → Show App in Finder** to find the actual bundle path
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

1. Start the gateway in a terminal, leaving it running:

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

3. Pass the endpoint to Playwright and use the existing context and page:

   ```js
   const { chromium } = require('playwright');

   // Obtain this value from `chromeless-cdp.cjs url <app-id>` or the open command.
   const browser = await chromium.connectOverCDP(process.env.CHROMELESS_CDP_URL);
   const context = browser.contexts()[0];
   const page = context.pages()[0];
   console.log(await page.title());
   await browser.close(); // Disconnects Playwright; does not close the Chromeless browser.
   ```

   Select the intended page by URL when the app has multiple pages. Do not use `browser.newContext()`
   for the handoff: it creates an isolated context with different cookies. `connectOverCDP` is a
   Chromium-only connection and does not offer all guarantees of Playwright's native protocol.

Open more apps in the same way. The gateway uses their app IDs as names and gives each app a
separate secret URL. Manage enabled apps from another terminal:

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
