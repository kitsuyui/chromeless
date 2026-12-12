/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import execAsync from '../../exec-async';
import downloadAsync from '../../network/download-async';
import parseArgs from '../../parse-args';
import { quoteShellArg } from '../../shell-quote';
import { initializeChromiumLocalState } from './chromium-local-state';
import { createTmpPathCleaner, parseInstallOpts } from './install-app-forked-lite-bootstrap';
import { getExecFileContent, obj2Strings, strings2Obj } from './install-app-forked-lite-helpers';
import { buildInstallRuntime } from './install-app-forked-lite-runtime';
import { configureMinimalBrowser } from './minimal-browser-profile';
import { renderAppIcon } from './render-icon-variants';

const fsExtra = require('fs-extra');

const tmpPathCleaner = createTmpPathCleaner({
  remove: (tmpPath) => fsExtra.remove(tmpPath),
  writeStderr: (message) => {
    process.stderr.write(message);
  },
});

// set this event as soon as possible in the process
process.on('uncaughtException', (e) => {
  process.send({
    error: {
      name: e.name,
      message: e.message,
      stack: e.stack,
    },
  });
  void tmpPathCleaner.removeTmpPath().then(() => {
    process.exit(1);
  });
});

const fs = require('fs');
const os = require('os');
const path = require('path');
const sudo = require('@vscode/sudo-prompt');

const getEngineInfo = require('./get-engine-info');
const getEngineAppPath = require('./get-engine-app-path');
const packageJson = require('../../../../package.json');

const argv = parseArgs([
  'engine',
  'id',
  'name',
  'url',
  'icon',
  'opts',
  'helperPath',
  'homePath',
  'appDataPath',
  'installationPath',
  'requireAdmin',
  'username',
  'cacheRoot',
  'browserPath',
  'tmpPath',
]);
const {
  engine,
  id,
  name,
  url,
  icon,
  helperPath,
  homePath,
  installationPath,
  tmpPath: providedTmpPath,
  username,
} = argv;
const opts = parseInstallOpts(argv.opts);
opts.minimal = opts.minimal !== false;
const runtime = buildInstallRuntime({
  engine,
  homePath,
  installationPath,
  id,
  requireAdmin: argv.requireAdmin,
  url,
});
const { allAppsPath, appFolderName, finalPath, requireAdmin, useTabs } = runtime;

const iconFileName = 'app.icns';
const isUrl = (value) => URL.canParse(value);

const sudoAsync = (prompt) =>
  new Promise((resolve, reject) => {
    const sudoOpts = {
      name: 'Chromeless',
    };
    process.env.USER = username;
    sudo.exec(prompt, sudoOpts, (error, stdout, stderr) => {
      if (error) {
        return reject(error);
      }
      return resolve(stdout);
    });
  });

const browserBundleName = `${name}.app`;

const tmpPath = providedTmpPath ?? fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-'));
tmpPathCleaner.setTmpPath(tmpPath);
const appFolderPath = path.join(tmpPath, appFolderName);
// Mock Electron for backward compatibility
const contentsPath = path.join(appFolderPath, 'Contents');
const resourcesPath = path.join(contentsPath, 'Resources');
const appAsarUnpackedPath = path.join(resourcesPath, 'app.asar.unpacked');
const packageJsonPath = path.join(appAsarUnpackedPath, 'package.json');
const appJsonPath = path.join(appAsarUnpackedPath, 'build', 'app.json');
const publicIconIcnsPath = path.join(resourcesPath, 'icon.icns');
const publicIconPngPath = path.join(appAsarUnpackedPath, 'build', 'icon.png');

const buildResourcesPath = path.join(tmpPath, 'build-resources');
const iconIcnsPath = path.join(buildResourcesPath, 'e.icns');
const iconPngPath = path.join(buildResourcesPath, 'e.png');

const cleanupAndExit = (code) => {
  void tmpPathCleaner.removeTmpPath().then(() => {
    process.exit(code);
  });
};

process.on('SIGTERM', () => {
  cleanupAndExit(1);
});

process.on('SIGINT', () => {
  cleanupAndExit(1);
});

process.on('exit', () => {
  if (tmpPathCleaner.isTmpPathCleaned()) return;
  try {
    fs.rmSync(tmpPath, { force: true, recursive: true });
    tmpPathCleaner.markTmpPathCleaned();
  } catch (cleanupError) {
    process.stderr.write(
      `Failed to synchronously remove temporary install directory ${tmpPath}: ${
        cleanupError instanceof Error
          ? cleanupError.stack || cleanupError.message
          : String(cleanupError)
      }\n`,
    );
  }
});

const helperDestPath = path.join(resourcesPath, 'chromeless-helper');

const engineInfo = getEngineInfo(engine);

Promise.resolve()
  .then(() => {
    if (!id || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id)) {
      throw new Error('Invalid application ID.');
    }
    if (!name || path.basename(name) !== name) throw new Error('Invalid application name.');
    if (!engineInfo) {
      return Promise.reject(new Error('Engine is not supported.'));
    }
    return null;
  })
  .then(() => {
    process.send({
      progress: {
        percent: 5, // estimated
        desc: 'Installing...',
      },
    });

    if (isUrl(icon)) {
      return downloadAsync(icon, iconPngPath, undefined);
    }

    return fsExtra.copy(icon, iconPngPath);
  })
  .then(() => renderAppIcon(iconPngPath, iconIcnsPath))
  .then(() => {
    process.send({
      progress: {
        percent: 40, // estimated
        desc: 'Installing...',
      },
    });

    return Promise.resolve()
      .then(() => fsExtra.ensureDir(appAsarUnpackedPath))
      .then(() => fsExtra.copy(iconPngPath, publicIconPngPath))
      .then(() => fsExtra.copy(iconIcnsPath, publicIconIcnsPath))
      .then(() => fsExtra.copy(helperPath, helperDestPath))
      .then(() => {
        const execFilePath = path.join(contentsPath, 'MacOS', 'chromeless_root_app');
        return fsExtra
          .outputFile(
            execFilePath,
            getExecFileContent({
              appFolderName: browserBundleName,
              engineExecFile: engineInfo.execFile,
              engineUserDataDir: engineInfo.userDataDir,
              id,
              url,
              useTabs,
              minimal: opts.minimal,
            }),
          )
          .then(() => fsExtra.chmod(execFilePath, '755'));
      })
      .then(() => {
        const infoPlistPath = path.join(contentsPath, 'Info.plist');
        const infoPlistContent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
<key>CFBundleExecutable</key>
<string>chromeless_root_app</string>
<key>CFBundleIconFile</key>
<string>icon.icns</string>
<key>CFBundleIdentifier</key>
<string>com.chromeless.${engine}.${id}</string>
<key>LSUIElement</key>
<true/>
</dict>
</plist>
`;
        return fsExtra.outputFile(infoPlistPath, infoPlistContent);
      })
      .then(() => {
        const browserPath = getEngineAppPath(engine, homePath);

        // init cloned Chromium app
        const clonedBrowserPath = path.join(resourcesPath, browserBundleName);
        const clonedBrowserContentsPath = path.join(clonedBrowserPath, 'Contents');
        const browserContentsPath = path.join(browserPath, 'Contents');

        const p = [];

        // resources dir
        // overwrite app name
        fsExtra.readdirSync(path.join(browserContentsPath, 'Resources')).forEach((itemName) => {
          if (itemName.endsWith('.lproj')) {
            const stringsContent = fsExtra.readFileSync(
              path.join(browserContentsPath, 'Resources', itemName, 'InfoPlist.strings'),
              'utf8',
            );
            const strings = strings2Obj(stringsContent);

            // overwrite values
            strings.CFBundleName = name;
            strings.CFBundleDisplayName = name;
            strings.CFBundleGetInfoString =
              'The app is created with Chromeless. Copyright © Google LLC. All rights reserved.';

            const clonedStringsPath = path.join(
              clonedBrowserContentsPath,
              'Resources',
              itemName,
              'InfoPlist.strings',
            );
            fsExtra.ensureFileSync(clonedStringsPath);
            fsExtra.writeFileSync(
              clonedStringsPath,
              obj2Strings(strings),
              { encoding: 'utf16le' }, // Google use UTF-8, but Apple recommends using UTF-16
            );
          } else if (itemName !== iconFileName) {
            p.push(
              fsExtra.ensureSymlink(
                path.join(browserContentsPath, 'Resources', itemName),
                path.join(clonedBrowserContentsPath, 'Resources', itemName),
              ),
            );
          }
        });
        // overwrite icon
        p.push(
          fsExtra.copy(
            iconIcnsPath,
            path.join(clonedBrowserContentsPath, 'Resources', iconFileName),
          ),
        );

        // symlinks for other files & dirs
        fsExtra.readdirSync(browserContentsPath, { withFileTypes: true }).forEach((item) => {
          if (item.name !== 'Resources') {
            // symlink one more level deeper
            if (item.isDirectory()) {
              fsExtra
                .readdirSync(path.join(browserContentsPath, item.name))
                .forEach((subItemName) => {
                  p.push(
                    fsExtra.ensureSymlink(
                      path.join(browserContentsPath, item.name, subItemName),
                      path.join(clonedBrowserContentsPath, item.name, subItemName),
                    ),
                  );
                });
            } else {
              p.push(
                fsExtra.ensureSymlink(
                  path.join(browserContentsPath, item.name),
                  path.join(clonedBrowserContentsPath, item.name),
                ),
              );
            }
          }
        });

        return Promise.all(p);
      });
  })
  .then(() => {
    const packageJsonContent = JSON.stringify({
      version: packageJson.scriptVersion,
    });
    return fsExtra.writeFileSync(packageJsonPath, packageJsonContent);
  })
  .then(() => {
    const appJson = JSON.stringify({
      id,
      name,
      url,
      engine,
      opts,
    });
    return fsExtra.writeFileSync(appJsonPath, appJson);
  })
  .then(() => {
    const profilePath = path.join(
      homePath,
      'Library',
      'Application Support',
      'Chromeless',
      'ChromiumProfiles',
      id,
    );
    const legacyProfilePath = path.join(homePath, '.chromeless', 'chromium-data', id);
    if (!fsExtra.existsSync(profilePath) && fsExtra.existsSync(legacyProfilePath)) {
      fsExtra.moveSync(legacyProfilePath, profilePath);
    }

    fsExtra.ensureDirSync(profilePath);
    configureMinimalBrowser(profilePath, opts.minimal);
    fsExtra.ensureFileSync(path.join(profilePath, 'First Run'));
    initializeChromiumLocalState(path.join(profilePath, 'Local State'));
  })
  .then(async () => {
    if (requireAdmin === 'true') {
      return sudoAsync(
        `mkdir -p ${quoteShellArg(allAppsPath)} && rm -rf ${quoteShellArg(finalPath)} && mv ${quoteShellArg(appFolderPath)} ${quoteShellArg(finalPath)}`,
      );
    }
    // in v20.5.2 and below, '/Applications/Chromeless Apps' owner is set to `root`
    // need to correct to user to install apps without sudo
    if (installationPath === '/Applications/Chromeless Apps') {
      fsExtra.ensureDirSync(installationPath);
      // https://unix.stackexchange.com/a/7732
      const installationPathOwner = await execAsync(
        "ls -ld '/Applications/Chromeless Apps' | awk '{print $3}'",
      );
      if (installationPathOwner.trim() === 'root') {
        // https://askubuntu.com/questions/6723/change-folder-permissions-and-ownership
        // https://stackoverflow.com/questions/23714097/sudo-chown-command-not-found
        await sudoAsync(
          `/usr/sbin/chown -R ${quoteShellArg(username)} '/Applications/Chromeless Apps'`,
        );
      }
    }
    return fsExtra.move(appFolderPath, finalPath, { overwrite: true });
  })
  .then(() => tmpPathCleaner.removeTmpPath())
  .then(() => {
    process.exit(0);
  })
  .catch((e) =>
    tmpPathCleaner.removeTmpPath().then(() => {
      process.send({
        error: {
          name: e.name,
          message: e.message,
          stack: e.stack,
        },
      });
      process.exit(1);
    }),
  );
