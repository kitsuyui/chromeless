/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { app, dialog } from 'electron';
import { deliver, destinations } from './destinations';
import { chooseLink } from './picker';
import { createRouter } from './router';
import { normalizeRules, validateRuleChanges } from './rules';

const { getPreference, setPreference } = require('../preferences');
const list = () => destinations(app.getPath('home'), getPreference('installationPath'));

export function configureLinks(input?: unknown) {
  const choices = list().map(({ key, label }) => ({ key, label }));
  const current = normalizeRules(getPreference('linkRules')) ?? [];
  if (input === undefined) return { choices, rules: current };
  const rules = validateRuleChanges(input, current, new Set(choices.map((c) => c.key)));
  setPreference('linkRules', rules);
  return { choices, rules };
}

export const router = createRouter({
  list,
  rules: () => getPreference('linkRules'),
  open: deliver,
  failed: (reason) => {
    if (reason === 'overflow') {
      dialog.showErrorBox(
        'Too many links',
        'Some links could not be queued. Try opening them again after the pending links.',
      );
      return;
    }
    dialog.showErrorBox(
      'Link unavailable',
      'Check that the browser and selected profile are still installed and accessible.',
    );
  },
  choose: chooseLink,
});
