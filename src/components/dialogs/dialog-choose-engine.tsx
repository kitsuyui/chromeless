/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import HelpIcon from '@mui/icons-material/Help';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import PropTypes from 'prop-types';
import React from 'react';

import connectComponent from '../../helpers/connect-component';

import { close, create, updateForm } from '../../state/dialog-choose-engine/actions';
import EngineList from '../shared/engine-list';
import EnhancedDialogTitle from '../shared/enhanced-dialog-title';
import HelpTooltip from '../shared/help-tooltip';
import { MinimalBrowserOption } from './minimal-browser-option';

const styles = (theme) => ({
  grid: {
    marginTop: theme.spacing(1),
  },
  dialogActions: {
    borderTop: `1px solid ${theme.palette.divider}`,
    margin: 0,
    padding: theme.spacing(1),
  },
  inline: {
    display: 'inline',
  },
  content: {
    paddingLeft: 0,
    paddingRight: 0,
  },
});

const DialogChooseEngine = ({
  classes,
  engine,
  name,
  opts,
  onClose,
  onCreate,
  onUpdateForm,
  open,
  url,
}) => (
  <Dialog fullWidth maxWidth="sm" onClose={onClose} open={open}>
    <EnhancedDialogTitle onClose={onClose} disableTypography>
      <Grid container direction="row" alignItems="center" spacing={1}>
        <Grid item>
          <Typography variant="subtitle1">
            Choose a Browser Engine for&nbsp;
            {name}
          </Typography>
        </Grid>
        <Grid item>
          <HelpTooltip
            title={
              <Typography variant="body2" color="textPrimary">
                Choose a browser for {name}. To use another browser later, clone this app and sign
                in to the new profile.
              </Typography>
            }
          >
            <HelpIcon color="disabled" />
          </HelpTooltip>
        </Grid>
      </Grid>
    </EnhancedDialogTitle>
    <DialogContent className={classes.content}>
      <EngineList
        onEngineSelected={(selectedEngine) => onUpdateForm({ engine: selectedEngine })}
        engine={engine}
        isMultisite={!url}
      />
      <Grid sx={{ px: 3, pb: 1 }}>
        <MinimalBrowserOption
          checked={opts?.minimal !== false}
          onChange={(minimal) => onUpdateForm({ opts: { ...opts, minimal } })}
        />
      </Grid>
    </DialogContent>
    <DialogActions className={classes.dialogActions}>
      <Button onClick={onClose}>Cancel</Button>
      <Button color="primary" onClick={onCreate}>
        Install
      </Button>
    </DialogActions>
  </Dialog>
);

DialogChooseEngine.defaultProps = {
  url: null,
};

DialogChooseEngine.propTypes = {
  classes: PropTypes.object.isRequired,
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

export default connectComponent(DialogChooseEngine, mapStateToProps, actionCreators, styles);
