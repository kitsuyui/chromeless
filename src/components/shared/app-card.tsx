/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import MoreVertIcon from '@mui/icons-material/MoreVert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import PropTypes from 'prop-types';
import React from 'react';
import defaultIcon from '../../assets/default-icon.png';
import { INSTALLED } from '../../constants/app-statuses';
import { isSupportedEngine } from '../../constants/supported-engines';
import connectComponent from '../../helpers/connect-component';
import getEngineIcon from '../../helpers/get-engine-icon';
import getEngineName from '../../helpers/get-engine-name';
import { toFileUrlIfLocalPath } from '../../helpers/local-file-url';
import { getRelatedPathsAsync } from '../../invokers';
import {
  requestCancelInstallApp,
  requestCancelUpdateApp,
  requestOpenApp,
  requestOpenInBrowser,
  requestUninstallApp,
} from '../../senders';
import { updateApp } from '../../state/app-management/actions';
import { open as openDialogChooseEngine } from '../../state/dialog-choose-engine/actions';
import { open as openDialogCreateCustomApp } from '../../state/dialog-create-custom-app/actions';
import { open as openDialogEditApp } from '../../state/dialog-edit-app/actions';
import { getPendingActionState } from './app-card-actions-state';
import { createAppCardMenuTemplate } from './app-card-menu';
import { selectAppCardProps } from './app-card-state';
import InstallationProgress from './installation-progress';
import { profileDetail } from './profile-detail';

const SharingButton = ({
  name,
  shared,
  onClick,
}: {
  name: string;
  shared?: boolean;
  onClick: () => void;
}) => (
  <Button
    aria-label={shared ? `Shared with Playwright for ${name}` : `Playwright for ${name}`}
    variant="outlined"
    startIcon={
      shared ? (
        <Box
          component="span"
          sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'currentColor' }}
        />
      ) : undefined
    }
    sx={{ minWidth: 106, bgcolor: shared ? 'action.selected' : undefined }}
    onClick={onClick}
  >
    {shared ? 'Shared' : 'Playwright'}
  </Button>
);

const AppCard = (props) => {
  const {
    cancelable,
    category,
    shared,
    onManage,
    engine,
    icon,
    iconThumbnail,
    id,
    isOutdated,
    name,
    onOpenDialogChooseEngine,
    onOpenDialogCreateCustomApp,
    onOpenDialogEditApp,
    onUpdateApp,
    opts,
    status,
    url,
    version,
  } = props;

  const combinedOpts = { ...opts };
  if (category) {
    combinedOpts.category = category;
  }

  const supported = isSupportedEngine(engine);
  const engineName = engine ? getEngineName(engine) : '';
  const engineIcon = engine ? getEngineIcon(engine) : null;

  const showMenu = () => {
    const template = createAppCardMenuTemplate(
      {
        cancelable,
        combinedOpts,
        engine,
        engineName,
        icon,
        id,
        isOutdated,
        name,
        onOpenDialogCreateCustomApp,
        onOpenDialogEditApp,
        onUpdateApp,
        showItemInFolder: window.remote.shell.showItemInFolder,
        status,
        url,
        version,
      },
      {
        getRelatedPathsAsync,
        requestCancelInstallApp,
        requestCancelUpdateApp,
        requestOpenInBrowser,
        requestUninstallApp,
      },
    );

    const menu = window.remote.Menu.buildFromTemplate(template);
    menu.popup(window.remote.getCurrentWindow());
  };

  const installedActions = () => (
    <>
      {isOutdated && supported && (
        <Button size="small" onClick={() => onUpdateApp(id)}>
          Update
        </Button>
      )}
      {supported ? (
        <SharingButton
          name={name}
          shared={shared}
          onClick={() => onManage({ id, name, detail, icon: iconPath })}
        />
      ) : (
        <Button
          variant="outlined"
          onClick={() =>
            onOpenDialogCreateCustomApp({
              name: `${name} 2`,
              url,
              urlDisabled: !url,
              icon,
            })
          }
        >
          Clone
        </Button>
      )}
      <Button
        variant="contained"
        aria-label={`Open ${name}`}
        onClick={() => requestOpenApp(id, name)}
      >
        Open
      </Button>
    </>
  );
  const pendingActions = () => {
    const pending = getPendingActionState({ cancelable, status, version });
    if (pending.showProgress)
      return (
        <Box sx={{ width: 40 }}>
          <InstallationProgress defaultDesc="Checking requirements..." />
        </Box>
      );
    return (
      <Button
        disabled={pending.disabled}
        onClick={() => onOpenDialogChooseEngine(id, name, url, icon, combinedOpts)}
      >
        {pending.label}
      </Button>
    );
  };
  const iconPath =
    iconThumbnail || icon ? toFileUrlIfLocalPath(iconThumbnail || icon) : defaultIcon;
  const detail = profileDetail(engine, url);
  return (
    <Paper
      component="article"
      aria-label={name}
      variant="outlined"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        height: 76,
        boxSizing: 'border-box',
        pl: 1.75,
        pr: 1,
      }}
      onContextMenu={showMenu}
    >
      <Box
        component="img"
        alt=""
        src={iconPath}
        width={46}
        height={46}
        sx={{ mr: 0.5, objectFit: 'contain' }}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="subtitle1"
          noWrap
          title={name}
          sx={{ fontWeight: 600, lineHeight: 1.45 }}
        >
          {name}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25 }}>
          {supported && engineIcon && <img src={engineIcon} width={15} height={15} alt="" />}
          <Typography noWrap title={detail} variant="body2" color="text.secondary">
            {detail}
          </Typography>
        </Box>
      </Box>
      {status === INSTALLED ? installedActions() : pendingActions()}
      <Tooltip title="More options">
        <IconButton size="small" aria-label={`More Options for ${name}`} onClick={showMenu}>
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Paper>
  );
};

AppCard.defaultProps = {
  category: undefined,
  engine: null,
  iconThumbnail: null,
  opts: {},
  status: null,
  url: null,
  version: null,
};

AppCard.propTypes = {
  cancelable: PropTypes.bool.isRequired,
  category: PropTypes.string,
  shared: PropTypes.bool,
  onManage: PropTypes.func.isRequired,
  engine: PropTypes.string,
  icon: PropTypes.string,
  iconThumbnail: PropTypes.string,
  id: PropTypes.string.isRequired,
  isOutdated: PropTypes.bool.isRequired,
  name: PropTypes.string.isRequired,
  onOpenDialogChooseEngine: PropTypes.func.isRequired,
  onOpenDialogCreateCustomApp: PropTypes.func.isRequired,
  onOpenDialogEditApp: PropTypes.func.isRequired,
  onUpdateApp: PropTypes.func.isRequired,
  opts: PropTypes.object,
  status: PropTypes.string,
  url: PropTypes.string,
  version: PropTypes.string,
};

const actionCreators = {
  openDialogChooseEngine,
  openDialogCreateCustomApp,
  openDialogEditApp,
  updateApp,
};

export default connectComponent(AppCard, selectAppCardProps, actionCreators);
