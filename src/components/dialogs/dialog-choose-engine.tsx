/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import PropTypes from 'prop-types';
import React from 'react';

import connectComponent from '../../helpers/connect-component';

import { close, create, updateForm } from '../../state/dialog-choose-engine/actions';
import EngineList from '../shared/engine-list';
import { MinimalBrowserOption } from './minimal-browser-option';

const DialogChooseEngine = ({ engine, name, opts, onClose, onCreate, onUpdateForm, open, url }) => (
  <Dialog fullWidth maxWidth="xs" onClose={onClose} open={open}>
    <DialogTitle sx={{ overflowWrap: 'anywhere' }}>Set up {name}</DialogTitle>
    <DialogContent>
      <EngineList
        onEngineSelected={(selectedEngine) => onUpdateForm({ engine: selectedEngine })}
        engine={engine}
        isMultisite={!url}
      />

      <MinimalBrowserOption
        checked={opts?.minimal !== false}
        onChange={(minimal) => onUpdateForm({ opts: { ...opts, minimal } })}
      />
    </DialogContent>
    <DialogActions sx={{ px: 2, pb: 2 }}>
      <Button onClick={onClose}>Cancel</Button>
      <Button variant="contained" onClick={onCreate}>
        Install
      </Button>
    </DialogActions>
  </Dialog>
);

DialogChooseEngine.defaultProps = {
  url: null,
};

DialogChooseEngine.propTypes = {
  engine: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  opts: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onCreate: PropTypes.func.isRequired,
  onUpdateForm: PropTypes.func.isRequired,
  open: PropTypes.bool.isRequired,
  url: PropTypes.string,
};

const mapStateToProps = (state) => {
  const {
    open,
    form: { name, url, engine, opts },
  } = state.dialogChooseEngine;

  return {
    engine,
    opts,
    name,
    url,
    open,
  };
};

const actionCreators = {
  close,
  create,
  updateForm,
};

export default connectComponent(DialogChooseEngine, mapStateToProps, actionCreators);
