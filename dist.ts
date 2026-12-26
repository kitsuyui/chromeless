/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
/* eslint-disable no-console */
const builder = require('electron-builder');
const { notarize } = require('@electron/notarize');

const { Arch, Platform } = builder;

const { exec } = require('child_process');

// sometimes, notarization works but *.app does not have a ticket stapled to it
// this ensure the *.app has the notarization ticket
const verifyNotarizationAsync = (filePath) =>
  new Promise((resolve, reject) => {
    // eslint-disable-next-line no-console
    console.error(`xcrun stapler validate ${filePath.replace(/ /g, '\\ ')}`);

    exec(`xcrun stapler validate ${filePath.replace(/ /g, '\\ ')}`, (e, stdout, stderr) => {
      if (e instanceof Error) {
        reject(e);
        return;
      }

      if (stderr) {
        reject(new Error(stderr));
        return;
      }

      if (stdout.indexOf('The validate action worked!') > -1) {
        resolve(stdout);
      } else {
        reject(new Error(stdout));
      }
    });
  });

// use Arch.universal because
// electron-updater 4.3.10 -> 4.5.1 has a bug preventing
// Intel-based Macs from updating if there exists Arch.arm64 builds
// https://github.com/electron-userland/electron-builder/pull/6212
const universalTargets = Platform.MAC.createTarget(['zip', 'dmg'], Arch.universal);
const arm64DevelopmentTargets = Platform.MAC.createTarget(['dir'], Arch.arm64);
const isDevelopmentBuild = process.env.CSC_IDENTITY_AUTO_DISCOVERY === 'false';

const createBuildOptions = (targets) => ({
  targets,
  // Publish to GitHub Releases when building from a tag on CI.
  // electron-builder reads CI_BUILD_TAG (set by the workflow) to decide
  // whether 'onTag' triggers. Dev builds (CSC_IDENTITY_AUTO_DISCOVERY=false)
  // are never published.
  publish: isDevelopmentBuild ? 'never' : 'onTag',
  config: {
    appId: 'com.kitsuyui.chromeless',
    productName: 'Chromeless',
    publish: [{ provider: 'github', releaseType: 'release' }],
    asar: true,
    extraResources: [{ from: 'scripts/chromeless-cdp.cjs', to: 'chromeless-cdp.cjs' }],
    asarUnpack: [
      'default-app-icons/**/*',
      // Forked Node workers run with Electron's ASAR support disabled.
      'build/*.js',
      'build/chromeless-launcher',
    ],
    files: [
      'build/**/*',
      'bin/**/*',
      'default-app-icons/**/*',
      '!tests/**/*',
      '!docs/**/*',
      '!catalog/**/*',
      '!template/**/*',
      // phantomjs binary is up to 50Mb but unused. Remove to bring down app size
      '!node_modules/phantomjs-prebuilt/lib/phantom/bin/phantomjs',
      '!node_modules/phantomjs-prebuilt/lib/phantom/bin/phantomjs.exe',
      // heavy demo files
      '!node_modules/image-q/demo/**/*',
    ],
    directories: {
      buildResources: 'build-resources',
    },
    mac: {
      extendInfo: {
        CFBundleURLTypes: [
          {
            CFBundleURLName: 'Web URL',
            CFBundleTypeRole: 'Viewer',
            CFBundleURLSchemes: ['http', 'https'],
          },
        ],
      },
      category: 'public.app-category.utilities',
      hardenedRuntime: !isDevelopmentBuild,
      gatekeeperAssess: false,
      darkModeSupport: true,
      entitlements: 'build-resources/entitlements.mac.plist',
      entitlementsInherit: 'build-resources/entitlements.mac.plist',
    },
    afterSign: (context) => {
      // Only notarize app when forced in pull requests or when releasing using tag
      const shouldNotarize = Boolean(process.env.CI_BUILD_TAG);
      if (!shouldNotarize) return null;

      console.error('Notarizing app...');
      // https://kilianvalkhof.com/2019/electron/notarizing-your-electron-application/
      const { appOutDir } = context;

      const appName = context.packager.appInfo.productFilename;
      const appPath = `${appOutDir}/${appName}.app`;

      return notarize({
        appBundleId: 'com.kitsuyui.chromeless',
        appPath,
        appleId: process.env.APPLE_ID,
        appleIdPassword: process.env.APPLE_ID_PASSWORD,
      })
        .then(() => verifyNotarizationAsync(appPath))
        .then((notarizedInfo) => {
          // eslint-disable-next-line no-console
          console.error(notarizedInfo);
        });
    },
  },
});

Promise.resolve()
  .then(() => builder.build(createBuildOptions(universalTargets)))
  .then(() => {
    if (!isDevelopmentBuild) return null;

    console.error('Building arm64 development app...');
    return builder.build(createBuildOptions(arm64DevelopmentTargets));
  })
  .then(() => {
    console.error('build successful');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
