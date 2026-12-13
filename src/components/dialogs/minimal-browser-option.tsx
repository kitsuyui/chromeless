/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import Box from '@mui/material/Box';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';

type Props = { checked: boolean; onChange: (enabled: boolean) => void };

export const MinimalBrowserOption = ({ checked, onChange }: Props) => (
  <Box sx={{ mt: 2, pt: 1, borderTop: 1, borderColor: 'divider' }}>
    <Box
      component="label"
      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
    >
      <Typography variant="subtitle2">Minimal browser UI</Typography>
      <Switch checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </Box>
    <Typography variant="body2" color="text.secondary">
      Hide Lens and AI Mode shortcuts, disable the Lens overlay and skip startup prompts where
      supported.
    </Typography>
  </Box>
);
