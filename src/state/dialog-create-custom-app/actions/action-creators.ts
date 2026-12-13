/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import {
  DIALOG_CREATE_CUSTOM_APP_CLOSE,
  DIALOG_CREATE_CUSTOM_APP_DOWNLOADING_ICON_UPDATE,
  DIALOG_CREATE_CUSTOM_APP_FORM_UPDATE,
  DIALOG_CREATE_CUSTOM_APP_OPEN,
} from '../../../constants/actions';
import getStaticGlobal from '../../../helpers/get-static-global';
import validate from '../../../helpers/validate';
import { requestShowMessageBox } from '../../../senders';
import { isNameExisted } from '../../app-management/utils';
import { open as openDialogChooseEngine } from '../../dialog-choose-engine/actions';
import { siteIconAction } from '../../site-icon';
import {
  buildCreateCustomAppSubmission,
  getCreateCustomAppValidationRules,
} from './create-submission';

export const close = () => ({
  type: DIALOG_CREATE_CUSTOM_APP_CLOSE,
});

export const open = (form) => ({ type: DIALOG_CREATE_CUSTOM_APP_OPEN, form });

export const getIconFromInternet = siteIconAction(
  'dialogCreateCustomApp',
  DIALOG_CREATE_CUSTOM_APP_DOWNLOADING_ICON_UPDATE,
  DIALOG_CREATE_CUSTOM_APP_FORM_UPDATE,
);

export const updateForm = (changes) => (dispatch, getState) => {
  const { urlDisabled } = getState().dialogCreateCustomApp.form;

  dispatch({
    type: DIALOG_CREATE_CUSTOM_APP_FORM_UPDATE,
    changes: validate(changes, getCreateCustomAppValidationRules(urlDisabled)),
  });
};

export const create = () => (dispatch, getState) => {
  const state = getState();

  const { form } = state.dialogCreateCustomApp;

  const submission = buildCreateCustomAppSubmission({
    defaultIcon: getStaticGlobal('defaultIcon') as string,
    form,
    nameExists: isNameExisted(form.name, state),
    id: crypto.randomUUID(),
  });

  if (submission.status === 'invalid') {
    return dispatch(updateForm(submission.changes));
  }

  if (submission.status === 'duplicate') {
    requestShowMessageBox(submission.message, 'error');
    return null;
  }

  const { id, name, url, icon, opts } = submission.payload;
  dispatch(openDialogChooseEngine(id, name, url, icon, opts));

  dispatch(close());
  return null;
};
