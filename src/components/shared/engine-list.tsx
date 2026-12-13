/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import engines from '../../constants/engines';
import { requestOpenInBrowser } from '../../senders';

type Props = { engine: string; isMultisite?: boolean; onEngineSelected: (value: string) => void };

const EngineList = ({ engine, isMultisite = false, onEngineSelected }: Props) => {
  const [browser, mode] = engine.split('/');
  const tabbed = isMultisite || mode === 'tabs';
  const selected = engines[browser as keyof typeof engines];

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="subtitle2">Browser</Typography>
        {selected && (
          <Button
            size="small"
            endIcon={<OpenInNewIcon />}
            onClick={() => requestOpenInBrowser(selected.downloadUrl)}
          >
            Get {selected.engineName}
          </Button>
        )}
      </Box>
      <ToggleButtonGroup
        fullWidth
        exclusive
        aria-label="Browser"
        value={browser}
        onChange={(_, value) => {
          if (value) onEngineSelected(mode === 'tabs' ? value + '/tabs' : value);
        }}
      >
        {Object.entries(engines).map(([value, info]) => (
          <ToggleButton key={value} value={value} color="primary" sx={{ gap: 1 }}>
            <img alt="" width={22} height={22} src={info.iconPath} />
            {info.engineName}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {isMultisite ? (
        <Typography variant="body2" sx={{ mt: 1 }} color="text.secondary">
          Browsers always open with an address bar and tabs.
        </Typography>
      ) : (
        <>
          <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 1 }}>
            Window mode
          </Typography>
          <ToggleButtonGroup
            fullWidth
            exclusive
            size="small"
            aria-label="Window mode"
            value={engine}
            onChange={(_, value) => {
              if (value) onEngineSelected(value);
            }}
          >
            <ToggleButton color="primary" value={browser}>
              Standard
            </ToggleButton>
            <ToggleButton color="primary" value={browser + '/tabs'}>
              Tabbed
            </ToggleButton>
          </ToggleButtonGroup>
          <Typography variant="body2" sx={{ mt: 1 }} color="text.secondary">
            {tabbed
              ? 'Keep the address bar and tabs for browsing multiple pages.'
              : 'Open the site in its own window without the address bar or tabs.'}
          </Typography>
        </>
      )}
    </>
  );
};
export default EngineList;
