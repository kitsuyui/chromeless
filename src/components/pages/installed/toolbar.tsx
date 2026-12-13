/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import RefreshIcon from '@mui/icons-material/Refresh';
import SortIcon from '@mui/icons-material/Sort';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useDispatch, useSelector } from 'react-redux';
import { requestGetInstalledApps, requestSetPreference } from '../../../senders';
import type store from '../../../state';
import type { RootState } from '../../../state';
import { updateAllApps } from '../../../state/app-management/actions';
import { getOutdatedAppsAsList } from '../../../state/app-management/utils';

type Props = { count: number; browsersOnly: boolean; onRefresh: () => void };

const Toolbar = ({ count, browsersOnly, onRefresh }: Props) => {
  const dispatch = useDispatch<typeof store.dispatch>();
  const order = useSelector((state: RootState) => state.preferences.sortInstalledAppBy);
  const outdated = useSelector((state: RootState) => getOutdatedAppsAsList(state).length);
  const searching = useSelector((state: RootState) => Boolean(state.installed.activeQuery));
  const unit = searching ? 'result' : browsersOnly ? 'browser' : 'app';
  const sort = () => {
    const options = [
      { val: 'name', name: 'Name (A–Z)' },
      { val: 'name/desc', name: 'Name (Z–A)' },
      { val: 'last-updated', name: 'Last updated' },
    ];
    const template = options.map(({ val, name }) => ({
      type: 'checkbox' as const,
      label: name,
      click: () => requestSetPreference('sortInstalledAppBy', val),
      checked: val === order,
    }));
    window.remote.Menu.buildFromTemplate(template).popup(window.remote.getCurrentWindow());
  };
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', py: 1 }}>
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
        {count} {unit}
        {count === 1 ? '' : 's'}
      </Typography>
      {!browsersOnly && !searching && outdated > 0 && (
        <Button size="small" sx={{ mr: 1 }} onClick={() => dispatch(updateAllApps())}>
          Update all ({outdated})
        </Button>
      )}
      <Tooltip title="Sort by">
        <IconButton size="small" aria-label="Sort by" onClick={sort}>
          <SortIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Tooltip title="Refresh">
        <IconButton
          size="small"
          aria-label="Refresh"
          onClick={() => {
            requestGetInstalledApps();
            onRefresh();
          }}
        >
          <RefreshIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
};

export default Toolbar;
