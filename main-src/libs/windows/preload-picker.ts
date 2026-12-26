/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { ipcRenderer } from 'electron';

type LinkOptions = {
  host: string;
  path: string;
  unavailable: boolean;
  choices: { name: string; detail: string }[];
};

function moveFocus(key: string, matches: HTMLButtonElement[], input: HTMLInputElement) {
  const current = matches.indexOf(document.activeElement as HTMLButtonElement);
  if (key === 'ArrowUp' && current === 0) input.focus();
  else if (key === 'ArrowDown') matches[(current + 1) % matches.length].focus();
  else matches[current < 0 ? matches.length - 1 : current - 1].focus();
}

function initials(name: string) {
  const words = name.trim().split(/\s+/u);
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words.at(-1))[0] : '';
  return (first + last).toUpperCase();
}

function renderPicker({ host, path, unavailable, choices }: LinkOptions) {
  const input = document.querySelector('input');
  const list = document.getElementById('choices');
  document.querySelector('h1').textContent = host;
  const pathLabel = document.getElementById('path');
  pathLabel.textContent = path;
  pathLabel.title = path;
  document.getElementById('status').textContent = unavailable
    ? 'Saved destination unavailable. Choose another app.'
    : 'Where would you like to open this link?';
  const finish = (index: number) => ipcRenderer.send('choose-link', index);
  document.getElementById('cancel').onclick = () => finish(-1);
  const buttons = choices.map(({ name, detail }, index) => {
    const button = document.createElement('button');
    const icon = document.createElement('b');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = initials(name);
    icon.dataset.color = String(index % 3);
    const text = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = name;
    const subtitle = document.createElement('small');
    subtitle.textContent = detail;
    text.append(title, subtitle);
    button.append(icon, text);
    button.title = [name, detail].join(' · ');
    button.onclick = () => finish(index);
    return button;
  });
  let matches = buttons;
  input.oninput = () => {
    const query = input.value.trim().toLowerCase();
    matches = buttons.filter((button) => button.title.toLowerCase().includes(query));
    list.replaceChildren(...matches);
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No matching apps or browsers';
      list.append(empty);
    }
  };
  list.replaceChildren(...buttons);
  document.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') return finish(-1);
    if (event.key === 'Enter' && event.target === input && matches.length === 1) {
      event.preventDefault();
      matches[0].click();
    }
    if (!matches.length || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    moveFocus(event.key, matches, input);
  });
  input.focus();
}
ipcRenderer.once('link-options', (_event, options: LinkOptions) => renderPicker(options));
