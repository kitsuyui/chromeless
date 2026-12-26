# Chromeless [![License: MPL 2.0](https://img.shields.io/badge/License-MPL%202.0-brightgreen.svg)](LICENSE)

![Coverage](https://raw.githubusercontent.com/kitsuyui/octocov-central/main/badges/kitsuyui/chromeless/coverage.svg)
[![TODO/FIXME](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/maintenance-comments.svg)](https://github.com/kitsuyui/chromeless/search?q=%28TODO+OR+FIXME%29&type=code)
[![Type escape](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/type-escape.svg)](https://github.com/kitsuyui/chromeless/search?q=%28%22as+any%22+OR+%22%3A+any%22+OR+%22%40ts-ignore%22+OR+%22%40ts-expect-error%22%29&type=code)
[![Lint suppression](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/lint-suppression.svg)](https://github.com/kitsuyui/chromeless/search?q=%28eslint-disable+OR+biome-ignore%29&type=code)
[![Electron webPreferences](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/electron-web-preferences-risk.svg)](https://github.com/kitsuyui/chromeless/search?q=%28nodeIntegration%3A+true+OR+contextIsolation%3A+false%29&type=code)

[![macOS](https://github.com/kitsuyui/chromeless/actions/workflows/macos.yml/badge.svg)](https://github.com/kitsuyui/chromeless/actions/workflows/macos.yml)

**Chromeless** turns websites into macOS apps using **Google Chrome** or **Chromium**.
Each app has its own profile, cookies, and site data. Stay signed in to multiple accounts
on the same site, [route links to the right account](#route-web-links-on-macos) and
choose which one to share with an AI agent through Playwright.

The two mail apps below open the same site. Only **Mail · Work** has a Playwright URL.

![All apps with only Mail · Work shared](build-resources/demos/screenshot-chromeless-app.png)

## Getting started

Install Google Chrome (stable) or Chromium in `/Applications` or `~/Applications`.
[Build and run Chromeless from source](#development) on macOS.

1. In **All apps**, choose **New site app** for a specific URL or **New browser** for
   a separate tabbed browser with no starting URL.
2. Give the profile a distinct name, such as *Mail · Work*. For a site app, enter its URL.
   Select **Continue**.
3. Choose your browser. Site apps can use **Standard** for a window without an address bar
   or tabs, or **Tabbed** to keep both. Choose **Install**.
4. Choose **Open** to use the app yourself. To let an agent work in the same window,
   follow the [Playwright steps](#hand-off-a-task-to-an-ai-agent) below.

Search by name or site in **All apps**. **Browsers** shows only apps without a starting URL.
Use **Preferences → New app defaults** to set the default browser and site window mode.
To add a second account, choose **⋮ → Clone**, give the copy a new name and sign in again.
The new profile starts without the original account's cookies.

### Minimal browser UI

Leave **Minimal browser UI** on when choosing a browser to reduce distractions. Chromeless
always skips the first-run tour. Minimal UI also asks the browser to skip default-browser
prompts, suppress What's New, and disable the
[Lens overlay](https://github.com/chromium/chromium/blob/main/components/lens/lens_features.cc).
It also hides the [Lens and AI Mode shortcuts](https://github.com/chromium/chromium/blob/main/components/omnibox/browser/omnibox_pref_names.h)
in the address bar of the app's default profile. Browser versions and policies can affect
which settings take effect. Websites can still show their own Lens or AI features.

To change this later, quit the generated app, then choose **⋮ → Edit** in
Chromeless, toggle **Minimal browser UI**, and click **Save**. Turning it off removes the
extra launch flags and restores the previous shortcut settings. Session restore and
Playwright sharing have separate controls.

## Route web links on macOS

Launch the packaged **Chromeless** app. To receive HTTP and HTTPS links from other
apps, search System Settings for **Default web browser** and choose **Chromeless**.
Choose another browser there to turn this off. Chromeless never changes the default.
You can also send a link explicitly without changing it:

```sh
open -a Chromeless 'https://example.com/work?view=all#today'
```

![Choosing a profile for GitHub notifications](build-resources/demos/screenshot-chromeless-link-picker.png)

Choose an isolated app or browser by name or ID, or open the link in regular
Google Chrome. Type to filter, press Enter for a single match, or press Esc to
cancel. The picker shows the host and path. The destination receives the full
link, including its query and fragment, in the selected profile. Standard apps
use an app window and tabbed apps use a tab. Existing apps with an installed
engine and an intact profile need no rebuild for routing through Chromeless.

Routing never starts Playwright sharing. An agent already connected to a shared
profile can see tabs opened there. Stop sharing before routing private links to that profile.
Chromeless queues up to 32 waiting links and alerts you if additional links are dropped.

In **Preferences → Link routing**, enter an exact hostname such as `example.com`,
a path such as `/work`, and a destination. Choose **Add rule**. Use **Edit** and
**Save changes** to redirect future links, or **Delete** to remove a rule.
Restoring preferences clears the rules. You can save up to 250 rules.
If any stored rule is invalid or duplicated, Chromeless ignores the entire set
so a broader rule cannot silently redirect a link. Saving a new set replaces it.

- Hostnames are case-insensitive. Use ASCII (Punycode for international domains).
  A rule covers both web schemes and all ports, excluding subdomains.
- Paths are case-sensitive. Use the URL-encoded path without a query or fragment.
  `/work` matches `/work` and `/work/docs`, but skips `/worker`. Use `/` for the whole host.
  The longest matching path wins. Duplicate host and path pairs are rejected.
- **Unmatched links** defaults to **Ask each time**. Choose **Google Chrome (regular)**
  to send other links to Chrome automatically. A rule for a missing app or a replaced
  profile still prompts for a choice. Edit the rule to confirm its new destination.
- Links containing credentials or literal whitespace are rejected.

For example, route `github.com/acme` to **GitHub · Work** and
`github.com/my-user` to **GitHub · Personal**. Keep **Ask each time** for shared
pages such as `github.com/notifications` where the URL alone cannot identify the account.

![Routing GitHub links by organization and username](build-resources/demos/screenshot-chromeless-link-rules.png)

### Send a link directly to one app

Newly created and updated apps also accept HTTP and HTTPS links from macOS.
Use **Update all** on older apps to enable direct delivery. An explicit app
destination bypasses the manager's rules and opens the link in that profile
instead of opening the configured start page. For example, replace `work` with
your app ID and adjust the installation folder if needed.

```sh
open -a "$HOME/Applications/Chromeless Apps/work.app" 'https://github.com/notifications'
```

Opening an app without a link keeps its usual start page and restore behavior.

## Hand off a task to an AI agent

For example, you can ask an agent to summarize open pull requests using your work
GitHub account while keeping your personal and test accounts separate.

```mermaid
flowchart TB
    accTitle: Hand off the work account to an AI agent
    accDescr: You sign in to three GitHub accounts in separate Chromeless apps. Only the work app shares its signed-in session with the agent through Playwright.
    You["You sign in to each<br/>Chromeless app"]
    Personal["GitHub · Personal<br/>Profile A · Not shared"]
    Work["GitHub · Work<br/>Profile B · Shared"]
    Test["GitHub · Test<br/>Profile C · Not shared"]
    You --> Personal
    You --> Work
    You --> Test
    Work <-->|"You share this session<br/>via Playwright"| Agent["AI agent<br/>Summarizes open PRs"]
    classDef selected fill:#dcfce7,stroke:#15803d,stroke-width:2px,color:#14532d
    class Work selected
```

1. If the app is already open normally, quit it. In **All apps**, choose **Playwright**
   beside the app you want to share. Check its name and site.
2. Choose **Open for Playwright & copy URL**. Sign in and complete any two-factor
   authentication yourself before giving the URL to a trusted agent.
3. Have the agent connect with `chromium.connectOverCDP()` and use the existing browser
   context. You can follow along in the same window.
4. Choose **Shared → Stop sharing** to revoke the URL and disconnect gateway clients.
   Quit the app to close its debugging port.

**Treat the URL like a password.** It grants control of all tabs and signed-in accounts in
that profile. **Shared** means the gateway has a URL for the app. It does not indicate
whether a client is connected.

![Playwright controls for Mail · Work](build-resources/demos/screenshot-chromeless-playwright.png)

**Restore session after closing** is optional and independent of sharing. It can restore
session cookies when the app reopens, subject to the site's sign-in rules. See the
[Playwright guide](docs/cdp.md) for session restore, the local gateway, and example code.

## Development

Use macOS with the Xcode Command Line Tools, Node.js 24.11.1 or newer, and Bun 1.3.13.
The build compiles a universal macOS URL handler. Installing a generated app from
a packaged release does not require a compiler.

```sh
git clone https://github.com/kitsuyui/chromeless.git
cd chromeless
bun install
bun run start
```

Use `node --test scripts/launcher.test.cjs` on macOS to check the native URL handler.
Run `bun run test` for unit and gateway tests, `bun run build` for the renderer and Electron
bundles, or `bun run dist-dev` for an unsigned macOS build. See the
[maintenance guide](docs/maintenance.md) for other checks.

## License

Chromeless is a maintained fork of [webcatalog/chromeless](https://github.com/webcatalog/chromeless)
under the [Mozilla Public License 2.0](LICENSE).
