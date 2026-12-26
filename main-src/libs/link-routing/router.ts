/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { matchRule, normalizeRules, parseLink } from './rules';

export type Choice = { key: string; label: string; name?: string; detail?: string };
type Options<T extends Choice> = {
  list: () => T[];
  rules: () => unknown;
  choose: (raw: string, choices: Choice[], unavailable: boolean) => Promise<string | undefined>;
  open: (target: T, raw: string) => Promise<void>;
  failed: (reason?: 'overflow') => void;
};

export function createRouter<T extends Choice>({ list, rules, choose, open, failed }: Options<T>) {
  const queue: { raw: string; url: URL }[] = [];
  let overflow = false;
  let ready = false;
  let running = false;
  async function route({ raw, url }: { raw: string; url: URL }) {
    const choices = list();
    const key = matchRule(url, normalizeRules(rules()) ?? []);
    const target = choices.find((c) => c.key === key);
    if (target) return open(target, raw);
    if (!choices.length) return failed();
    const selected = await choose(raw, choices, key !== undefined);
    if (!ready || !selected) return;
    const original = choices.find((c) => c.key === selected);
    const verified = list().find((c) => c.key === selected && c.label === original?.label);
    if (verified) await open(verified, raw);
    else failed();
  }
  function reportOverflow() {
    if (!overflow) return;
    overflow = false;
    failed('overflow');
  }
  async function drain() {
    if (!ready || running) return;
    running = true;
    try {
      while (queue.length) {
        reportOverflow();
        if (!ready) return;
        await route(queue.shift()).catch(() => failed());
      }
    } finally {
      running = false;
    }
  }
  return {
    hasPending: () => queue.length > 0 || running,
    receive(raw: string) {
      const url = parseLink(raw);
      if (!url) return drain();
      if (queue.length >= 32) overflow = true;
      else queue.push({ raw, url });
      return drain();
    },
    start() {
      ready = true;
      return drain();
    },
    stop() {
      ready = false;
      queue.length = 0;
      overflow = false;
    },
  };
}
