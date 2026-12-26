/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
export type Rule = { host: string; path: string; target: string };

// The only catch-all is an explicit opt-in to the regular browser.
export const regularFallback: Rule = { host: '*', path: '/', target: 'chrome' };

export function parseLink(raw: unknown) {
  if (
    typeof raw !== 'string' ||
    raw.length > 16384 ||
    !/^https?:\/\/[^/?#]/i.test(raw) ||
    /[\s\\\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(raw) ||
    /^https?:\/\/[^/?#]*@/i.test(raw)
  )
    return null;
  try {
    const url = new URL(raw);
    return url.hostname && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function validHostPattern(host: string, path: string, target: string) {
  if (!host.includes('*')) return true;
  return (
    host === regularFallback.host &&
    path === regularFallback.path &&
    target === regularFallback.target
  );
}

export function normalizeRules(input: unknown): Rule[] | null {
  if (!Array.isArray(input) || input.length > 250) return null;
  const rules: Rule[] = [];
  for (const item of input) {
    const { host, path, target } = item ?? {};
    if (typeof host !== 'string' || typeof path !== 'string' || typeof target !== 'string')
      return null;
    const url = parseLink(`https://${host}${path}`);
    if (
      !url ||
      !path.startsWith('/') ||
      url.pathname !== path ||
      /[?#]/.test(path) ||
      url.hostname !== host.toLowerCase() ||
      !validHostPattern(host, path, target) ||
      !/^(chrome|app:[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}:\d+:\d+)$/.test(target)
    )
      return null;
    if (rules.some((r) => r.host === url.hostname && r.path === path)) return null;
    rules.push({ host: url.hostname, path, target });
  }
  return rules;
}

export function matchRule(url: URL, rules: Rule[]) {
  const match = rules
    .filter(
      ({ host, path }) =>
        url.hostname === host &&
        (url.pathname === path || url.pathname.startsWith(path.endsWith('/') ? path : `${path}/`)),
    )
    .sort((a, b) => b.path.length - a.path.length)[0];
  return match?.target ?? rules.find((rule) => rule.host === regularFallback.host)?.target;
}

export function validateRuleChanges(input: unknown, current: Rule[], available: Set<string>) {
  const rules = normalizeRules(input);
  if (
    !rules ||
    rules.some(
      (rule) =>
        !available.has(rule.target) &&
        !current.some(
          (r) => r.target === rule.target && r.host === rule.host && r.path === rule.path,
        ),
    )
  )
    throw new Error('Invalid link rules');
  return rules;
}
