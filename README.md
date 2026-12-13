# Chromeless [![License: MPL 2.0](https://img.shields.io/badge/License-MPL%202.0-brightgreen.svg)](LICENSE)

![Coverage](https://raw.githubusercontent.com/kitsuyui/octocov-central/main/badges/kitsuyui/chromeless/coverage.svg)
[![TODO/FIXME](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/maintenance-comments.svg)](https://github.com/kitsuyui/chromeless/search?q=%28TODO+OR+FIXME%29&type=code)
[![Type escape](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/type-escape.svg)](https://github.com/kitsuyui/chromeless/search?q=%28%22as+any%22+OR+%22%3A+any%22+OR+%22%40ts-ignore%22+OR+%22%40ts-expect-error%22%29&type=code)
[![Lint suppression](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/lint-suppression.svg)](https://github.com/kitsuyui/chromeless/search?q=%28eslint-disable+OR+biome-ignore%29&type=code)
[![Electron webPreferences](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/electron-web-preferences-risk.svg)](https://github.com/kitsuyui/chromeless/search?q=%28nodeIntegration%3A+true+OR+contextIsolation%3A+false%29&type=code)

[![macOS](https://github.com/kitsuyui/chromeless/actions/workflows/macos.yml/badge.svg)](https://github.com/kitsuyui/chromeless/actions/workflows/macos.yml)

**Chromeless** turns websites into macOS apps using **Google Chrome** or **Chromium**.
Each app has its own profile, cookies, and site data. Stay signed in to multiple accounts
on the same site and choose which one to share with an AI agent through Playwright.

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

Use macOS, Node.js 24.11.1 or newer, and Bun 1.3.13.

```sh
git clone https://github.com/kitsuyui/chromeless.git
cd chromeless
bun install
bun run start
```

Run `bun run test` for unit and gateway tests, `bun run build` for the renderer and Electron
bundles, or `bun run dist-dev` for an unsigned macOS build. See the
[maintenance guide](docs/maintenance.md) for other checks.

## License

Chromeless is a maintained fork of [webcatalog/chromeless](https://github.com/webcatalog/chromeless)
under the [Mozilla Public License 2.0](LICENSE).
