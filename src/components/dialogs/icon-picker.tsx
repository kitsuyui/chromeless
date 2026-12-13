/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import defaultIcon from '../../assets/default-icon.png';
import { getAppIconPath, selectLocalImage } from './app-icon';

type Props = {
  icon?: string | null;
  internetIcon?: string | null;
  downloadingIcon: boolean;
  urlDisabled: boolean;
  url: string;
  urlError?: string;
  onGetIconFromInternet: () => void;
  onUpdateForm: (changes: { icon: string | null; internetIcon: null }) => void;
  editable?: boolean;
};

export const IconPicker = ({
  icon,
  internetIcon,
  downloadingIcon,
  urlDisabled,
  url,
  urlError,
  onGetIconFromInternet,
  onUpdateForm,
  editable = true,
}: Props) => {
  const select = () =>
    selectLocalImage({
      onSelect: (next) => onUpdateForm({ icon: next, internetIcon: null }),
      showOpenDialog: (options) => window.remote.dialog.showOpenDialog(options),
    });
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2 }}>
      <Box
        component="img"
        alt="App icon"
        width={54}
        height={54}
        sx={{ objectFit: 'contain' }}
        src={getAppIconPath({ icon, internetIcon, defaultIcon })}
      />
      <Box>
        <Typography variant="subtitle2">App icon</Typography>
        {editable ? (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5, ml: -0.6 }}>
            <Button size="small" onClick={select} disabled={downloadingIcon}>
              Choose image…
            </Button>
            {!urlDisabled && (
              <Button
                size="small"
                disabled={!url || !!urlError || !URL.canParse(url) || downloadingIcon}
                onClick={() => onGetIconFromInternet()}
              >
                {downloadingIcon ? 'Finding icon…' : 'Use site icon'}
              </Button>
            )}
            {(icon || internetIcon) && (
              <Button
                size="small"
                color="inherit"
                onClick={() => onUpdateForm({ icon: null, internetIcon: null })}
                disabled={downloadingIcon}
              >
                Reset
              </Button>
            )}
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Clone this app to change its icon.
          </Typography>
        )}
      </Box>
    </Box>
  );
};
