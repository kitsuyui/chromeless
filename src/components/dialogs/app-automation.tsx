/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import React, { useEffect, useRef, useState } from 'react';
import { isSupportedEngine } from '../../constants/supported-engines';
import { type AutomationStatus, appAutomation } from '../../invokers';

type Props = { active: boolean; engine: string | null; id: string; name: string };
const getErrorMessage = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);

export const AppAutomation = ({ active, engine, id, name }: Props) => {
  const supported = isSupportedEngine(engine);
  const [status, setStatus] = useState<AutomationStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const generation = useRef(0);

  useEffect(() => {
    if (!active || !supported || !id || !name) return;
    const current = ++generation.current;
    setStatus(null);
    setBusy(false);
    setError('');
    setNotice('');
    appAutomation('status', { id, name }).then(
      (value) => {
        if (generation.current === current) setStatus(value);
      },
      (reason) => {
        if (generation.current === current) setError(getErrorMessage(reason));
      },
    );
    return () => {
      generation.current++;
    };
  }, [active, supported, id, name]);

  if (!active || !supported) return null;
  const perform = async (action: 'set-restore' | 'start' | 'stop', enabled?: boolean) => {
    const current = generation.current;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await appAutomation(action, { id, name }, enabled);
      if (generation.current === current) {
        setStatus(result);
        setNotice(
          {
            start: 'Playwright URL copied. Treat it like a password.',
            stop: 'Shared URL revoked. Quit the app to stop its debugging port.',
            'set-restore': '',
          }[action],
        );
      }
    } catch (reason) {
      if (generation.current === current) setError(getErrorMessage(reason));
    } finally {
      if (generation.current === current) setBusy(false);
    }
  };

  return (
    <section aria-label="Automation">
      <Typography variant="subtitle1" sx={{ mt: 2 }}>
        Automation
      </Typography>
      <FormControlLabel
        control={
          <Switch
            checked={status?.restoreSession ?? false}
            disabled={!status || busy}
            onChange={(event) => void perform('set-restore', event.target.checked)}
          />
        }
        label="Restore session after closing"
      />
      <Typography variant="body2">
        Retains session cookies across app restarts. The setting is saved immediately and applies on
        the next launch; sign out to end a session.
      </Typography>
      {status?.restoreSession && !status.normalLaunchSupported && (
        <Typography variant="body2">
          Use “Open for Playwright” or update this app for session restore on ordinary launches.
        </Typography>
      )}
      <Button
        variant="outlined"
        size="small"
        sx={{ mt: 1, mr: 1 }}
        disabled={!status || busy}
        onClick={() => void perform('start')}
      >
        Open for Playwright &amp; Copy URL
      </Button>
      <Button
        size="small"
        sx={{ mt: 1 }}
        disabled={!status?.shared || busy}
        onClick={() => void perform('stop')}
      >
        Stop Sharing
      </Button>
      <Typography variant="body2" sx={{ mt: 1 }}>
        The URL grants access to this signed-in app. Quit the app to stop its debugging port. If it
        is already open without automation, quit it before starting.
      </Typography>
      {notice && (
        <Typography role="status" variant="body2">
          {notice}
        </Typography>
      )}
      {error && (
        <Typography role="alert" color="error" variant="body2">
          {error}
        </Typography>
      )}
    </section>
  );
};
