/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { type Rule, regularFallback } from '../../../../main-src/libs/link-routing/rules';
import type { RootState } from '../../../state';
import { findEditingRule } from './model';

type Choice = { key: string; label: string };
const empty: Rule = { host: '', path: '/', target: '' };
const configure = (rules?: Rule[]) =>
  window.ipcRenderer.invoke('link-routing', rules) as Promise<{ choices: Choice[] }>;

export default function LinkRouting() {
  const rules = useSelector((state: RootState) => state.preferences.linkRules) as Rule[];
  const exact = rules.filter((rule) => rule.host !== regularFallback.host);
  const useRegular = exact.length !== rules.length;
  const [choices, setChoices] = useState<Choice[]>([]);
  const [draft, setDraft] = useState(empty);
  const [editing, setEditing] = useState<Rule | null>(null);
  const original = findEditingRule(rules, editing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    configure()
      .then((result) => {
        if (active) setChoices(result.choices);
      })
      .catch(() => setError('Could not load destinations.'));
    return () => {
      active = false;
    };
  }, []);
  function reset() {
    setDraft(empty);
    setEditing(null);
    setError('');
  }
  async function save(next: Rule[]) {
    setBusy(true);
    try {
      setChoices((await configure(next)).choices);
      reset();
    } catch {
      setError(
        'Could not save. Check the exact hostname, encoded path and destination. Each host and path pair must be unique.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={1.5} sx={{ p: 2 }}>
      <Typography variant="body2">
        To receive links, select Chromeless as your default web browser in macOS System Settings. If
        a saved app is unavailable, Chromeless always asks before opening the link.
      </Typography>
      <TextField
        size="small"
        select
        label="Unmatched links"
        value={useRegular ? 'chrome' : 'ask'}
        disabled={busy || !!editing}
        onChange={(e) => save(e.target.value === 'chrome' ? [...exact, regularFallback] : exact)}
      >
        <MenuItem value="ask">Ask each time</MenuItem>
        <MenuItem value="chrome" disabled={!choices.some((c) => c.key === 'chrome')}>
          Google Chrome (regular)
        </MenuItem>
      </TextField>
      <Typography variant="body2">
        An exact hostname covers HTTP and HTTPS on every port. The longest matching path wins. Use /
        for all paths.
      </Typography>
      {exact.map((rule) => (
        <Stack direction="row" key={rule.host + rule.path} alignItems="center">
          <Typography variant="body2" sx={{ flex: 1, overflowWrap: 'anywhere' }}>
            {rule.host}
            {rule.path} →{' '}
            {choices.find((c) => c.key === rule.target)?.label ?? 'Unavailable (ask each time)'}
          </Typography>
          <Button
            disabled={busy}
            onClick={() => {
              setEditing(rule);
              setDraft(rule);
              setError('');
            }}
          >
            Edit
          </Button>
          <Button disabled={busy} onClick={() => save(rules.filter((r) => r !== rule))}>
            Delete
          </Button>
        </Stack>
      ))}
      <TextField
        size="small"
        label="Hostname"
        placeholder="mail.example.com"
        value={draft.host}
        onChange={(e) => setDraft({ ...draft, host: e.target.value })}
      />
      <TextField
        size="small"
        label="Path prefix"
        value={draft.path}
        onChange={(e) => setDraft({ ...draft, path: e.target.value })}
      />
      <TextField
        size="small"
        select
        label="Destination"
        value={choices.some((c) => c.key === draft.target) ? draft.target : ''}
        onChange={(e) => setDraft({ ...draft, target: e.target.value })}
      >
        {choices.map((c) => (
          <MenuItem key={c.key} value={c.key}>
            {c.label}
          </MenuItem>
        ))}
      </TextField>
      {editing && !original && (
        <Typography role="alert" color="error" variant="body2">
          This rule changed or was deleted. Cancel or select a rule to edit again.
        </Typography>
      )}
      {error && (
        <Typography role="alert" color="error" variant="body2">
          {error}
        </Typography>
      )}
      <Stack direction="row">
        <Button
          disabled={
            busy ||
            !draft.host ||
            draft.host.includes('*') ||
            !draft.path ||
            !choices.some((c) => c.key === draft.target) ||
            (editing && !original)
          }
          onClick={() =>
            save(editing ? rules.map((r) => (r === original ? draft : r)) : [...rules, draft])
          }
        >
          {editing ? 'Save changes' : 'Add rule'}
        </Button>
        <Button disabled={busy} onClick={reset}>
          Cancel
        </Button>
      </Stack>
    </Stack>
  );
}
