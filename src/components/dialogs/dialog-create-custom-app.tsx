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
import {
  close,
  create,
  getIconFromInternet,
  updateForm,
} from '../../state/dialog-create-custom-app/actions';
import { IconPicker } from './icon-picker';

const DialogCreateCustomApp = (props) => {
  const {
    downloadingIcon,
    icon,
    internetIcon,
    name,
    nameError,
    onClose,
    onCreate,
    onGetIconFromInternet,
    onUpdateForm,
    open,
    url,
    urlDisabled,
    urlError,
  } = props;

  return (
    <Dialog fullWidth maxWidth="xs" onClose={onClose} open={open}>
      <DialogTitle>{urlDisabled ? 'New browser' : 'New site app'}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {urlDisabled ? 'Open any site with tabs.' : 'Start at a specific website.'} Use a name
          like “Mail · Work” to identify this separate profile.
        </Typography>
        <TextField
          autoFocus
          size="small"
          fullWidth
          id="name"
          label="Name"
          helperText={nameError}
          margin="normal"
          onChange={(e) => onUpdateForm({ name: e.target.value })}
          value={name}
          error={Boolean(nameError)}
        />
        {!urlDisabled && (
          <TextField
            fullWidth
            id="url"
            size="small"
            label="URL"
            helperText={urlError}
            margin="dense"
            onChange={(e) => onUpdateForm({ url: e.target.value })}
            value={url}
            error={Boolean(urlError)}
            variant="outlined"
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
        />
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={onCreate} disabled={downloadingIcon}>
          Continue
        </Button>
      </DialogActions>
    </Dialog>
  );
};

DialogCreateCustomApp.defaultProps = {
  icon: null,
  internetIcon: null,
  name: '',
  nameError: null,
  url: '',
  urlError: null,
};

DialogCreateCustomApp.propTypes = {
  downloadingIcon: PropTypes.bool.isRequired,
  icon: PropTypes.string,
  internetIcon: PropTypes.string,
  name: PropTypes.string,
  nameError: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onCreate: PropTypes.func.isRequired,
  onGetIconFromInternet: PropTypes.func.isRequired,
  onUpdateForm: PropTypes.func.isRequired,
  open: PropTypes.bool.isRequired,
  url: PropTypes.string,
  urlDisabled: PropTypes.bool.isRequired,
  urlError: PropTypes.string,
};

const mapStateToProps = (state) => {
  const {
    downloadingIcon,
    open,
    form: { icon, internetIcon, name, nameError, url, urlDisabled, urlError },
  } = state.dialogCreateCustomApp;

  return {
    downloadingIcon,
    icon,
    internetIcon,
    name,
    nameError,
    open,
    url,
    urlDisabled,
    urlError,
  };
};

const actionCreators = {
  close,
  create,
  getIconFromInternet,
  updateForm,
};

export default connectComponent(DialogCreateCustomApp, mapStateToProps, actionCreators);
