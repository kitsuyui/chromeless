/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { quoteShellArg } from '../../shell-quote';

const unescapeString = (str: string) => str.replace(/\\"/gim, '"');

const escapeString = (str: string) => str.replace(/"/gim, '\\"');

export type StringsFileValue =
  | string
  | {
      comment: string;
      value: string;
    };

export const strings2Obj = (
  data: string,
  wantComments = false,
): Record<string, StringsFileValue> => {
  let normalizedData = data;
  if (normalizedData.indexOf('\n') === -1) {
    normalizedData += '\n';
  }
  const re = /(?:\/\*(.+)\*\/\n)?(.+)\s*=\s*"(.+)";\n/gim;
  const res: Record<string, StringsFileValue> = {};
  let m = re.exec(normalizedData);
  while (m !== null) {
    if (m.index === re.lastIndex) {
      re.lastIndex += 1;
    }
    if (m[2].substring(0, 1) === '"') {
      m[2] = m[2].trim().slice(1, -1);
    }
    m[2] = m[2].trim();
    if (wantComments) {
      res[m[2]] = {
        value: unescapeString(m[3]),
        comment: m[1] || '',
      };
    } else {
      res[m[2]] = unescapeString(m[3]);
    }
    m = re.exec(normalizedData);
  }
  return res;
};

/* eslint-disable prefer-template */
export const obj2Strings = (obj: Record<string, StringsFileValue>) => {
  let data = '';
  Object.keys(obj).forEach((i) => {
    if (typeof obj[i] === 'object') {
      if (obj[i].comment && obj[i].comment.length > 0) {
        data += '/*' + obj[i].comment + '*/\n';
      }
      data += i + ' = "' + escapeString(obj[i].value) + '";\n';
    } else if (typeof obj[i] === 'string') {
      data += i + ' = "' + escapeString(obj[i]) + '";\n';
    }
  });
  return data;
};
/* eslint-enable prefer-template */

type ExecFileContentInput = {
  appFolderName: string;
  engineExecFile: string;
  engineUserDataDir: string;
  minimal: boolean;
  id: string;
  url: string | null;
  useTabs: boolean;
};

const getAppBundleShellPath = (appFolderName: string, basePathExpression: string) =>
  `${basePathExpression}/${quoteShellArg(appFolderName)}`;

const getChromiumProfileShellPath = (profileId: string) =>
  `"$HOME"/Library/Application\\ Support/Chromeless/ChromiumProfiles/${quoteShellArg(profileId)}`;

const getSessionRestoreFlagScript = (profileId: string) => `restoreSessionFlag=''
if [ -f ${getChromiumProfileShellPath(profileId)}/.chromeless-restore-session ] && [ ! -L ${getChromiumProfileShellPath(profileId)}/.chromeless-restore-session ]; then
  restoreSessionFlag='--restore-last-session'
  for arg in "$@"; do
    if [ "$arg" = '--restore-last-session' ]; then
      restoreSessionFlag=''
    fi
  done
fi`;

const getNativeMessagingHostsShellPath = (engineUserDataDir: string) =>
  `~/Library/Application\\ Support/${quoteShellArg(engineUserDataDir)}/NativeMessagingHosts`;

const getEngineExecShellPath = (appFolderName: string, engineExecFile: string) =>
  `${getAppBundleShellPath(appFolderName, '"$PWD"')}/Contents/MacOS/${quoteShellArg(engineExecFile)}`;

// Feature switches are local to the launched process, never the system browser.
const minimalFlags = [
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-features=LensOverlay,LensStandalone,LensOverlayOmniboxEntryPoint,WhatsNew',
].join(' ');

export const getExecFileContent = ({
  appFolderName,
  engineExecFile,
  engineUserDataDir,
  id,
  url,
  minimal,
  useTabs,
}: ExecFileContentInput) => {
  const profile = getChromiumProfileShellPath(id);
  const browserPath = getAppBundleShellPath(appFolderName, '"$PWD"');
  const startPage = useTabs
    ? `if ! grep -qs '"restore_on_startup":1' ${profile}/Default/'Secure Preferences' || [ ! -e ${profile}/Default/'Current Tabs' ]; then
  set -- ${quoteShellArg(url || '')} "$@"
fi`
    : `set -- --app=${quoteShellArg(url || '')} "$@"`;

  return `#!/bin/sh
cd "$(dirname "$0")/../Resources" || exit 1

if [ -d ${getNativeMessagingHostsShellPath(engineUserDataDir)} ]; then
  cp -rf ${getNativeMessagingHostsShellPath(engineUserDataDir)} ${profile}/NativeMessagingHosts
fi

if ${useTabs ? '[ "$#" -eq 0 ] && ' : ''}pgrep -f ${getEngineExecShellPath(appFolderName, engineExecFile)} >/dev/null; then
  exit 0
fi

${getSessionRestoreFlagScript(id)}
${url ? startPage : ''}
open -n ${browserPath} --args ${minimal ? minimalFlags : ''} --user-data-dir=${profile} --load-extension="$PWD"/chromeless-helper $restoreSessionFlag "$@"
`;
};
