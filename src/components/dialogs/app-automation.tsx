/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';
import { type AutomationStatus, appAutomation } from '../../invokers';

export type AutomationApp = { id: string; name: string; icon: string; detail: string };
type Props = { app: AutomationApp; onClose: () => void };

const statusError = 'Could not check this profile. Close this dialog and refresh the app list.';

const sharingLabel = (status: AutomationStatus | null, error: string) => {
  if (!status) return error ? 'Unavailable' : 'Checking…';
  return status.shared ? 'Shared' : 'Not shared';
};

export const AppAutomation = ({ app: { id, name, icon, detail }, onClose }: Props) => {
  const [status, setStatus] = useState<AutomationStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<'start' | 'stop' | null>(null);
  const generation = useRef(0);

  useEffect(() => {
    if (busy) return;
    const refresh = () => {
      const current = ++generation.current;
      appAutomation('status', { id, name }).then(
        (value) => {
          if (current === generation.current) {
            setStatus(value);
            setError((previous) => (previous === statusError ? '' : previous));
          }
        },
        () => {
          if (current === generation.current) {
            setStatus(null);
            setError(statusError);
          }
        },
      );
    };
    refresh();
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(() => {
      if (document.hasFocus()) refresh();
    }, 5000);
    return () => {
      generation.current++;
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, [id, name, busy]);

  const perform = async (action: 'set-restore' | 'start' | 'stop', enabled?: boolean) => {
    setBusy(true);
    setNotice(null);
    setError('');
    generation.current++;
    try {
      const result = await appAutomation(action, { id, name }, enabled);
      generation.current++;
      setStatus(result);
      if (action !== 'set-restore') setNotice(action);
    } catch (reason) {
      generation.current++;
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      fullWidth
      maxWidth="xs"
      open
      onClose={busy ? undefined : onClose}
      aria-labelledby="playwright-title"
    >
      <DialogTitle id="playwright-title">Playwright</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
          <Box
            component="img"
            alt=""
            src={icon}
            width={44}
            height={44}
            sx={{ objectFit: 'contain' }}
          />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
              {name}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {detail}
            </Typography>
          </Box>
        </Box>
        <Divider />
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 2 }}>
          <Typography component="h3" variant="subtitle2">
            Playwright access
          </Typography>
          <Typography
            variant="body2"
            role="status"
            sx={{ color: status?.shared ? 'primary.main' : 'text.secondary', fontWeight: 500 }}
          >
            {sharingLabel(status, error)}
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ my: 1 }}>
          Anyone with the URL can control all tabs and signed-in accounts in this profile.
          {status?.shared
            ? ' Stop sharing to revoke the URL and disconnect clients.'
            : ' If the app is already open normally, quit it first.'}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            variant={status?.shared ? 'outlined' : 'contained'}
            disabled={busy || !status}
            onClick={() => void perform('start')}
          >
            {status?.shared ? 'Open & copy URL' : 'Open for Playwright & copy URL'}
          </Button>
          {status?.shared && (
            <Button
              variant="outlined"
              color="error"
              disabled={busy}
              onClick={() => void perform('stop')}
            >
              Stop sharing
            </Button>
          )}
        </Box>
        {notice && status?.shared === (notice === 'start') && (
          <Alert severity="success" role="status" sx={{ mt: 1.5 }}>
            {notice === 'start'
              ? 'URL copied. Sign in to the right account before giving the URL to a trusted agent.'
              : 'URL revoked. Quit the app to close its debugging port.'}
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 1.5, overflowWrap: 'anywhere' }}>
            {error}
          </Alert>
        )}
        <RestoreOption
          status={status}
          busy={busy}
          onChange={(enabled) => void perform('set-restore', enabled)}
        />
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 1.5 }}>
        <Button disabled={busy} onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const RestoreOption = ({
  status,
  busy,
  onChange,
}: {
  status: AutomationStatus | null;
  busy: boolean;
  onChange: (enabled: boolean) => void;
}) => (
  <>
    <Divider sx={{ mt: 2, mb: 1 }} />
    <Box
      component="label"
      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
    >
      <Typography variant="subtitle2">Restore session after closing</Typography>
      <Switch
        disabled={busy || !status}
        checked={status?.restoreSession ?? false}
        onChange={(event) => onChange(event.target.checked)}
      />
    </Box>
    <Typography variant="body2" color="text.secondary">
      Changes are saved immediately. On the next launch, the browser can restore session cookies.
      Sign out to end a session.
    </Typography>
    {status?.restoreSession && !status.normalLaunchSupported && (
      <Alert severity="info" sx={{ mt: 1 }}>
        Update this app to restore sessions when opening it normally.
      </Alert>
    )}
  </>
);
