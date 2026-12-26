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
  minimal: boolean;
  id: string;
  url: string | null;
  useTabs: boolean;
};

// Feature switches are local to the launched process, never the system browser.
export const minimalFlags = [
  '--no-default-browser-check',
  '--disable-features=LensOverlay,LensStandalone,LensOverlayOmniboxEntryPoint,WhatsNew',
];

export const getExecFileContent = ({
  appFolderName,
  id,
  url,
  minimal,
  useTabs,
}: ExecFileContentInput) => {
  // With restore enabled, a URL argument would append an extra tab on every restart.
  const startPage = !url
    ? ''
    : useTabs
      ? `if [ "$restore" = false ] || [ ! -f "$profile/Local State" ]; then
  set -- ${quoteShellArg(url)} "$@"
fi`
      : `set -- --app=${quoteShellArg(url)} "$@"`;
  // A first-run window can leave a new app without a page for the CDP client.
  return `#!/bin/sh
cd "$(dirname "$0")/../Resources" || exit 1
profile="$HOME/Library/Application Support/Chromeless/ChromiumProfiles"/${quoteShellArg(id)}
marker="$profile/.chromeless-restore-session"

external=false
if [ "$#" -eq 1 ]; then
  case "$1" in
    [Hh][Tt][Tt][Pp][Ss]://*|[Hh][Tt][Tt][Pp]://*)
      [ -d "$profile" ] && [ ! -L "$profile" ] || exit 1
      [ ! -L "$profile/Default" ] && [ ! -L "$profile/Local State" ] || exit 1
      external=true
      ${useTabs ? 'set -- -- "$1"' : 'set -- "--app=$1"'}
      ;;
  esac
fi
restore=false
for arg in "$@"; do
  if [ "$arg" = '--restore-last-session' ]; then restore=true; fi
done
if [ "$restore" = false ] && [ -f "$marker" ] && [ ! -L "$marker" ]; then
  set -- --restore-last-session "$@"
  restore=true
fi
if [ "$external" = false ]; then
  :
  ${startPage}
fi
exec open -n "$PWD"/${quoteShellArg(appFolderName)} --args --no-first-run ${minimal ? minimalFlags.join(' ') : ''} --user-data-dir="$profile" "$@"
`;
};
