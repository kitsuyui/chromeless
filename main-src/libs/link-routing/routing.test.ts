/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { applyPreferenceCacheUpdate, mergePreferences } from '../preferences/preference-store';
import { deliver, destinations } from './destinations';
import { registerLinkEvents } from './events';
import { createRouter } from './router';
import {
  matchRule,
  normalizeRules,
  parseLink,
  regularFallback,
  validateRuleChanges,
} from './rules';

const spawn = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', () => ({ spawn }));

const raw = "HTTPS://Example.COM:443/a/../work/x?x=$(echo)&q=';#frag";
const rule = { host: 'Example.COM', path: '/work', target: 'app:mail:1:2' };
const chrome = { key: 'chrome', label: 'Google Chrome' };
const mail = { key: rule.target, label: 'Mail' };

it('matches only the exact host and longest complete path without rewriting input', () => {
  const rules = normalizeRules([{ ...rule, path: '/', target: 'chrome' }, rule]);
  expect(matchRule(parseLink(raw), rules)).toBe(mail.key);
  expect(matchRule(parseLink('http://example.com/work'), rules)).toBe(mail.key);
  expect(matchRule(parseLink('http://example.com/worker?x=/work'), rules)).toBe('chrome');
  for (const host of ['sub.example.com', 'example.com.evil', 'badexample.com']) {
    expect(matchRule(parseLink(`https://${host}/work`), rules)).toBeUndefined();
  }
  expect(mergePreferences({}, { linkRules: rules }).linkRules).toEqual(rules);
  for (const invalid of [
    { ...rule, host: '*.example.com' },
    { ...rule, path: '/../x' },
    { ...rule, target: '../app' },
    { ...rule, host: 'example.com', target: 'chrome' },
  ]) {
    expect(mergePreferences({}, { linkRules: [rule, invalid] }).linkRules).toEqual([]);
  }
});
it.each([
  'javascript:alert(1)',
  'file:///etc',
  '--flag',
  'http:///x',
  'https://a b',
  'https://u@x',
  'https://x\n',
  'https://x\\y',
  'https://x/\0',
])('rejects unsafe input %j', (value) => {
  expect(parseLink(value)).toBeNull();
});
it('serializes cold and warm requests, cancels, and asks on stale rules', async () => {
  const open = vi.fn();
  const choose = vi.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce('chrome');
  const list = vi.fn(() => [chrome, mail]);
  const router = createRouter({ rules: () => [rule], list, choose, open, failed: vi.fn() });
  expect(router.hasPending()).toBe(false);
  await router.receive('https://other.example');
  expect(router.hasPending()).toBe(true);
  await router.receive(raw);
  expect(choose).not.toHaveBeenCalled();
  await router.start();
  expect(open.mock.calls).toEqual([[mail, raw]]);
  expect(router.hasPending()).toBe(false);
  list.mockReturnValue([chrome]);
  await router.receive(raw);
  expect(choose).toHaveBeenCalledTimes(2);
  expect(open.mock.calls).toEqual([
    [mail, raw],
    [chrome, raw],
  ]);
});
it('checks the destination again after the picker closes', async () => {
  const open = vi.fn();
  const failed = vi.fn();
  const list = vi.fn().mockReturnValueOnce([mail]).mockReturnValue([chrome]);
  const router = createRouter({
    rules: () => [],
    list,
    choose: async () => mail.key,
    open,
    failed,
  });
  await router.start();
  await router.receive(raw);
  expect(open).not.toHaveBeenCalled();
  expect(failed).toHaveBeenCalledOnce();
});
it('uses the existing profile only, without shell, startup URL or debugging switches', async () => {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-links-')));
  try {
    const file = path.join(home, 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    const contents = path.join(home, 'Apps/mail.app/Contents');
    const json = path.join(contents, 'Resources/app.asar.unpacked/build/app.json');
    const profile = path.join(home, 'Library/Application Support/Chromeless/ChromiumProfiles/mail');
    for (const dir of [path.dirname(file), path.dirname(json), profile])
      fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, '', { mode: 0o755 });
    fs.writeFileSync(
      path.join(contents, 'Info.plist'),
      '<key>CFBundleIdentifier</key>\n    <string>com.chromeless.chrome.mail</string>',
    );
    const write = (id: string, engine = 'chrome/tabs') =>
      fs.writeFileSync(
        json,
        JSON.stringify({ id, name: 'Mail', engine, url: 'https://start.test' }),
      );
    const scan = () => destinations(home, '~/Apps');
    write('other');
    expect(scan()).toHaveLength(1);
    write('mail');
    const [regular, isolated] = scan();
    spawn.mockImplementation(() => {
      const child = Object.assign(new EventEmitter(), { unref: vi.fn() });
      queueMicrotask(() => child.emit('spawn'));
      return child;
    });
    await deliver(isolated, raw);
    await deliver(regular, raw);
    write('mail', 'chrome');
    await deliver(scan()[1], raw);
    const options = { shell: false, detached: true, stdio: 'ignore' };
    expect(spawn.mock.calls).toEqual([
      [file, ['--no-first-run', `--user-data-dir=${profile}`, '--', raw], options],
      [file, ['--', raw], options],
      [file, ['--no-first-run', `--user-data-dir=${profile}`, `--app=${raw}`], options],
    ]);
    fs.renameSync(profile, profile + '-old');
    fs.symlinkSync(profile + '-old', profile);
    expect(scan()).toEqual([regular]);
    fs.unlinkSync(profile);
    fs.mkdirSync(profile);
    expect(scan()[1].key).not.toBe(isolated.key);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

it('does not deliver a pending selection after shutdown', async () => {
  const open = vi.fn();
  const router = createRouter({
    list: () => [mail],
    rules: () => [],
    choose: async () => mail.key,
    open,
    failed: vi.fn(),
  });
  await router.start();
  const pending = router.receive(raw);
  router.stop();
  await pending;
  expect(open).not.toHaveBeenCalled();
});

it('persists added, changed and removed rules and keeps the cache on write failure', () => {
  const cachedPreferences = { linkRules: [] };
  const notify = vi.fn();
  const persist = vi.fn();
  const save = (value: unknown) =>
    applyPreferenceCacheUpdate({
      cachedPreferences,
      name: 'linkRules',
      value,
      notify,
      persist,
      setThemeSource: vi.fn(),
    });
  const added = normalizeRules([rule]);
  const edited = normalizeRules([{ ...rule, path: '/mail' }]);
  save(added);
  expect(cachedPreferences.linkRules).toEqual(added);
  save(edited);
  expect(cachedPreferences.linkRules).toEqual(edited);
  persist.mockImplementationOnce(() => {
    throw new Error('Write failed');
  });
  expect(() => save([])).toThrow('Write failed');
  expect(cachedPreferences.linkRules).toEqual(edited);
  expect(notify).toHaveBeenCalledTimes(2);
  save([]);
  expect(cachedPreferences.linkRules).toEqual([]);
});

it('handles packaged argv, cold and warm Apple events and a second invocation in order', async () => {
  const app = Object.assign(new EventEmitter(), { isPackaged: true });
  const open = vi.fn();
  const router = createRouter({
    list: () => [mail],
    rules: () => [rule],
    choose: vi.fn(),
    open,
    failed: vi.fn(),
  });
  const urls = [1, 2, 3, 4].map((i) => 'https://example.com/work/' + i);
  registerLinkEvents(app as unknown as Electron.App, router, ['bin', '--test', urls[0]]);
  const event = { preventDefault: vi.fn() };
  app.emit('open-url', event, urls[1]);
  expect(open).not.toHaveBeenCalled();
  await router.start();
  app.emit('open-url', event, urls[2]);
  app.emit('second-instance', {}, ['bin', urls[3]]);
  await vi.waitFor(() => expect(open.mock.calls).toEqual(urls.map((url) => [mail, url])));
  expect(event.preventDefault).toHaveBeenCalledTimes(2);
  app.emit('will-quit');
  app.emit('open-url', event, raw);
  expect(open).toHaveBeenCalledTimes(4);
});

it('reports a burst of dropped links once after startup and retains the first 32', async () => {
  const failed = vi.fn();
  const open = vi.fn();
  const router = createRouter({
    list: () => [mail],
    rules: () => [rule],
    choose: vi.fn(),
    open,
    failed,
  });
  const urls = Array.from({ length: 35 }, (_, i) => 'https://example.com/work/' + i);
  for (const url of urls) await router.receive(url);
  expect(failed).not.toHaveBeenCalled();
  await router.start();
  expect(failed.mock.calls).toEqual([['overflow']]);
  expect(open.mock.calls).toEqual(urls.slice(0, 32).map((url) => [mail, url]));
  await router.receive(raw);
  expect(open).toHaveBeenLastCalledWith(mail, raw);
});

it('allows keeping or deleting unavailable destinations but rejects new stale rules', () => {
  const current = normalizeRules([rule]);
  const update = (input: unknown) => validateRuleChanges(input, current, new Set(['chrome']));
  const added = { ...rule, path: '/', target: 'chrome' };
  expect(update([rule, added])).toEqual(normalizeRules([rule, added]));
  expect(update([])).toEqual([]);
  expect(() => update([{ ...rule, path: '/new' }])).toThrow();
  expect(() => update([rule, rule])).toThrow();
  expect(() => update(null)).toThrow();
  expect(
    matchRule(
      parseLink(raw),
      mergePreferences({}, { linkRules: [added, { ...rule, target: 'invalid' }] })
        .linkRules as typeof current,
    ),
  ).toBeUndefined();
  expect(matchRule(parseLink('http://example.com:8080/work'), current)).toBe(mail.key);
});

it('sends only unmatched links to an opted-in regular browser and asks on a stale match', async () => {
  const choose = vi.fn().mockResolvedValue(undefined);
  const open = vi.fn();
  const rules = [regularFallback, rule];
  const router = createRouter({
    list: () => [chrome],
    rules: () => rules,
    choose,
    open,
    failed: vi.fn(),
  });
  await router.start();
  const unmatched = 'https://example.com/workshop';
  await router.receive(unmatched);
  await router.receive(raw);
  expect(open.mock.calls).toEqual([[chrome, unmatched]]);
  expect(choose.mock.calls).toEqual([[raw, [chrome], true]]);
  expect(normalizeRules([{ ...regularFallback, target: mail.key }])).toBeNull();
  expect(normalizeRules([{ ...regularFallback, path: '/work' }])).toBeNull();
});
