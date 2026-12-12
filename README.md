# Chromeless [![License: MPL 2.0](https://img.shields.io/badge/License-MPL%202.0-brightgreen.svg)](LICENSE)

![Coverage](https://raw.githubusercontent.com/kitsuyui/octocov-central/main/badges/kitsuyui/chromeless/coverage.svg)
[![TODO/FIXME](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/maintenance-comments.svg)](https://github.com/kitsuyui/chromeless/search?q=%28TODO+OR+FIXME%29&type=code)
[![Type escape](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/type-escape.svg)](https://github.com/kitsuyui/chromeless/search?q=%28%22as+any%22+OR+%22%3A+any%22+OR+%22%40ts-ignore%22+OR+%22%40ts-expect-error%22%29&type=code)
[![Lint suppression](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/lint-suppression.svg)](https://github.com/kitsuyui/chromeless/search?q=%28eslint-disable+OR+biome-ignore%29&type=code)
[![Electron webPreferences](https://raw.githubusercontent.com/kitsuyui/chromeless/gh-counter-assets/badges/electron-web-preferences-risk.svg)](https://github.com/kitsuyui/chromeless/search?q=%28nodeIntegration%3A+true+OR+contextIsolation%3A+false%29&type=code)

|macOS|
|---|
|[![macOS](https://github.com/kitsuyui/chromeless/workflows/macOS/badge.svg)](https://github.com/kitsuyui/chromeless/actions?query=workflow:%22macOS%22)|

## Fork
This project is a maintained fork of [webcatalog/chromeless](https://github.com/webcatalog/chromeless), which is no longer actively developed upstream.

## Introduction
**Chromeless** turns websites into macOS apps. Install **Google Chrome** (stable) or
**Chromium** in `/Applications` or `~/Applications`. Each app has its own profile, separate
from your everyday browser and your other Chromeless apps.

Choose **Standard** for a site in its own window or **Tabbed** to keep the address bar and
tabs. A **Browser Instance** always uses tabs and can start without a specific website.

### Minimal browser UI

Leave **Minimal browser UI** on when choosing a browser to reduce distractions. Chromeless
always skips the first-run tour. Minimal UI also asks the browser to skip default-browser
prompts, suppress What's New, and
disable the [Lens overlay](https://github.com/chromium/chromium/blob/main/components/lens/lens_features.cc).
It also hides the [Lens and AI Mode shortcuts](https://github.com/chromium/chromium/blob/main/components/omnibox/browser/omnibox_pref_names.h)
in the address bar of the app's default profile. Browser versions and policies can affect
which settings take effect. Websites can still show their own Lens or AI features.

To change this later, quit the generated app, then choose **More Options → Edit** in
Chromeless, toggle **Minimal browser UI**, and click **Save**. Turning it off removes the
extra launch flags and restores the previous shortcut settings. Session restore and
Playwright sharing have separate controls.

- For an older Chrome or Chromium app, **Update** applies the new launcher with minimal UI
  enabled by default. You can turn it off in **Edit** before updating.
- Apps created with other browsers can still be opened, cloned, or uninstalled. **Clone**
  creates a separate app with a fresh profile. Choose Chrome or Chromium and sign in again.
  Chromeless skips these older browsers during updates. Uninstalling one removes only
  its app bundle and leaves its browser data in place.

Updating also removes the old helper extension. Chrome and Chromium manage sign-in and
session restore directly. Chromeless leaves the browser’s user agent and native messaging
hosts alone. Existing per-app profiles under `Chromeless/ChromiumProfiles` stay in place.
Chromeless no longer imports profiles from `~/.chromeless/chromium-data` or changes
ownership of shared installation folders. Choose a writable install location in
**Preferences** if an older shared folder is read-only.

### Keep accounts separate and hand off a task to an AI agent

You can stay signed in to several accounts on the same site by creating a separate Chromeless
app for each one. Each app has its own browser profile, cookies, and site data. For example,
you can ask an AI agent to summarize open pull requests using just your work GitHub account.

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

In Chromeless, choose **Open for Playwright & Copy URL** for the work app. Sign in and
complete any two-factor authentication yourself. When you're ready, connect the agent's
Playwright client using the work app's URL. You can follow along in the same window and
choose **Stop Sharing** to disconnect the agent.

Treat the URL like a password. See [Playwright handoff](docs/cdp.md) for setup, optional
session restore across restarts, and the limits of profile separation.

### Screenshots

![Chromeless for Mac](build-resources/demos/screenshot-chromeless-app.png)
![Chromeless for Mac - App Mode](build-resources/demos/screenshot-chromeless-youtube.png)
![Chromeless for Mac - Browser Instance Mode](build-resources/demos/screenshot-chromeless-browser-instance.png)


---

## Installation

No pre-built binaries are currently available for this fork. To run Chromeless, build from source using the steps in the [Development](#development) section below.

---

## Source Code
On the other hand, **the source code is freely available** for use, modification and distribution under the permissions, limitations and conditions listed in the [Mozilla Public License 2.0](LICENSE).

---

## Development
Requirements:

- macOS
- Node.js 24.11.1 or newer
- Bun 1.3.13

Run:
```bash
# clone the project:
git clone https://github.com/kitsuyui/chromeless.git
cd chromeless

# install the dependencies
bun install

# run the app
bun run start

# run tests with coverage
bun run test

# Build for production
bun run dist
```

See [Maintenance Strategy](docs/maintenance.md) for the current quality gates and refactoring
policy.
