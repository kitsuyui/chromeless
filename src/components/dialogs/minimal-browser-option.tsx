/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import React from 'react';

type Props = { editing?: boolean; checked: boolean; onChange: (enabled: boolean) => void };

export const MinimalBrowserOption = ({ editing = false, checked, onChange }: Props) => (
  <div>
    <FormControlLabel
      label="Minimal browser UI"
      control={<Switch checked={checked} onChange={(event) => onChange(event.target.checked)} />}
    />
    <Typography variant="body2" color="textSecondary">
      Hide Google Lens and AI Mode shortcuts in the address bar, disable the Lens overlay and skip
      startup prompts where supported.
      {editing && ' Quit the app before saving this change.'}
    </Typography>
  </div>
);
