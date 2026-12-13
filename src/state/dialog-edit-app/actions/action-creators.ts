/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import {
  DIALOG_EDIT_APP_CLOSE,
  DIALOG_EDIT_APP_DOWNLOADING_ICON_UPDATE,
  DIALOG_EDIT_APP_FORM_UPDATE,
  DIALOG_EDIT_APP_OPEN,
} from '../../../constants/actions';
import getStaticGlobal from '../../../helpers/get-static-global';
import validate from '../../../helpers/validate';
import { updateApp } from '../../app-management/actions';
import { siteIconAction } from '../../site-icon';
import { buildEditAppSubmission, getEditAppValidationRules } from './save-submission';

export const close = () => ({
  type: DIALOG_EDIT_APP_CLOSE,
});

export const open = (form) => ({
  type: DIALOG_EDIT_APP_OPEN,
  form,
});

export const getIconFromInternet = siteIconAction(
  'dialogEditApp',
  DIALOG_EDIT_APP_DOWNLOADING_ICON_UPDATE,
  DIALOG_EDIT_APP_FORM_UPDATE,
);

export const updateForm = (changes) => (dispatch, getState) => {
  const { urlDisabled } = getState().dialogEditApp.form;

  dispatch({
    type: DIALOG_EDIT_APP_FORM_UPDATE,
    changes: validate(changes, getEditAppValidationRules(urlDisabled)),
  });
};

export const updateFormOpts = (optsChanges) => (dispatch, getState) => {
  const { opts } = getState().dialogEditApp.form;

  dispatch({
    type: DIALOG_EDIT_APP_FORM_UPDATE,
    changes: {
      opts: {
        ...opts,
        ...optsChanges,
      },
    },
  });
};

export const save = () => (dispatch, getState) => {
  const state = getState();

  const { form } = state.dialogEditApp;
  const submission = buildEditAppSubmission({
    defaultIcon: getStaticGlobal('defaultIcon') as string,
    form,
  });
  if (submission.status === 'invalid') {
    return dispatch(updateForm(submission.changes));
  }

  const { id, name, url, icon, opts } = submission.payload;
  dispatch(updateApp(id, name, url, icon, opts));

  dispatch(close());
  return null;
};
