/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { getWebsiteIconUrlAsync } from '../invokers';

type DialogKey = 'dialogCreateCustomApp' | 'dialogEditApp';

const lookupIcon = async (url: string) => {
  try {
    return await getWebsiteIconUrlAsync(url);
  } catch {
    return null;
  }
};

export const siteIconAction = (key: DialogKey, progress: string, update: string) => {
  let latest = 0;
  const load = async (dispatch, getState) => {
    const { form, downloadingIcon } = getState()[key];
    const { url, urlDisabled, urlError } = form;
    if (downloadingIcon || !url || urlDisabled || urlError) return;
    const request = ++latest;
    dispatch({ type: progress, downloadingIcon: true });
    // Another profile can open the same dialog with the same URL during a lookup.
    const internetIcon = await lookupIcon(url);
    const current = getState()[key];
    if (request === latest) dispatch({ type: progress, downloadingIcon: false });
    if (request !== latest || !current.open || current.form !== form) return;
    if (internetIcon) {
      dispatch({ type: update, changes: { icon: null, internetIcon } });
      return;
    }
    await window.remote.dialog.showMessageBox(window.remote.getCurrentWindow(), {
      message: 'Could not load the site icon. Choose an image or try again.',
      buttons: ['OK'],
    });
  };
  return () => load;
};
