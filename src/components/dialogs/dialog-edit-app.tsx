/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PropTypes from 'prop-types';
import React from 'react';
import connectComponent from '../../helpers/connect-component';
import { open as openDialogCreateCustomApp } from '../../state/dialog-create-custom-app/actions';
import {
  close,
  getIconFromInternet,
  save,
  updateForm,
  updateFormOpts,
} from '../../state/dialog-edit-app/actions';
import { IconPicker } from './icon-picker';
import { MinimalBrowserOption } from './minimal-browser-option';

const DialogEditApp = (props) => {
  const {
    downloadingIcon,
    icon,
    id,
    internetIcon,
    name,
    onClose,
    onGetIconFromInternet,
    onSave,
    onUpdateForm,
    onUpdateFormOpts,
    opts,
    open,
    savable,
    url,
    urlDisabled,
    urlError,
    onOpenDialogCreateCustomApp,
  } = props;

  return (
    <Dialog fullWidth maxWidth="xs" onClose={onClose} open={open}>
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>Edit {name}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          Quit this app before saving. To use a different name or account, clone it and sign in
          again.
        </Typography>
        {!urlDisabled && (
          <TextField
            fullWidth
            id="url"
            size="small"
            label="URL"
            helperText={urlError}
            margin="normal"
            onChange={(e) => onUpdateForm({ url: e.target.value })}
            value={url}
            error={Boolean(urlError)}
          />
        )}
        <IconPicker
          icon={icon}
          internetIcon={internetIcon}
          downloadingIcon={downloadingIcon}
          url={url}
          urlDisabled={urlDisabled}
          urlError={urlError}
          onGetIconFromInternet={onGetIconFromInternet}
          onUpdateForm={onUpdateForm}
          editable={id.startsWith('custom-')}
        />
        <MinimalBrowserOption
          checked={opts?.minimal !== false}
          onChange={(minimal) => onUpdateFormOpts({ minimal })}
        />
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2 }}>
        <Button
          sx={{ mr: 'auto' }}
          disabled={downloadingIcon}
          onClick={() => {
            onClose();
            onOpenDialogCreateCustomApp({
              name: `${name} 2`,
              url,
              urlDisabled,
              icon: icon || internetIcon,
            });
          }}
        >
          Clone
        </Button>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={onSave} disabled={!savable || downloadingIcon}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

DialogEditApp.defaultProps = {
  icon: null,
  id: '',
  internetIcon: null,
  name: '',
  savable: false,
  url: '',
  urlDisabled: false,
  urlError: null,
};

DialogEditApp.propTypes = {
  downloadingIcon: PropTypes.bool.isRequired,
  icon: PropTypes.string,
  id: PropTypes.string,
  internetIcon: PropTypes.string,
  name: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onGetIconFromInternet: PropTypes.func.isRequired,
  onOpenDialogCreateCustomApp: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  onUpdateForm: PropTypes.func.isRequired,
  onUpdateFormOpts: PropTypes.func.isRequired,
  opts: PropTypes.object,
  open: PropTypes.bool.isRequired,
  savable: PropTypes.bool,
  url: PropTypes.string,
  urlDisabled: PropTypes.bool,
  urlError: PropTypes.string,
};

const mapStateToProps = (state) => {
  const {
    downloadingIcon,
    open,
    savable,
    form: { icon, id, internetIcon, name, opts, url, urlDisabled, urlError },
  } = state.dialogEditApp;

  return {
    downloadingIcon,
    icon,
    id,
    internetIcon,
    name,
    opts,
    open,
    savable,
    url,
    urlDisabled,
    urlError,
  };
};

const actionCreators = {
  close,
  save,
  getIconFromInternet,
  updateForm,
  updateFormOpts,
  openDialogCreateCustomApp,
};

export default connectComponent(DialogEditApp, mapStateToProps, actionCreators);
