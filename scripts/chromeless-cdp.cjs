#!/usr/bin/env node
/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const base = path.join(os.homedir(), 'Library', 'Application Support', 'Chromeless');
const defaults = { state: path.join(base, 'CDP'), profiles: path.join(base, 'ChromiumProfiles') };
const idPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const wsPattern = /^\/devtools\/browser\/[A-Za-z0-9-]+$/;

function validId(id) {
  if (typeof id !== 'string' || !idPattern.test(id) || id === '.' || id === '..') {
    throw new Error('Invalid application ID');
  }
  return id;
}

function privateDirectory(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stat = fs.lstatSync(dir);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    stat.mode & 0o077 ||
    (process.getuid && stat.uid !== process.getuid())
  ) {
    throw new Error(`State directory must be owned by you and private: ${dir}`);
  }
}

function writePrivate(file, content) {
  const tmp = `${file}.${crypto.randomBytes(12).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(content), { mode: 0o600, flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function sessionPath(state, id) {
  return path.join(state, `app-${validId(id)}.json`);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function readGateway(state) {
  const gateway = readJson(path.join(state, 'gateway.json'));
  if (
    !Number.isInteger(gateway.port) ||
    gateway.port < 1 ||
    gateway.port > 65535 ||
    !/^[a-f0-9]{64}$/.test(gateway.instance || '')
  ) {
    throw new Error('Invalid gateway state');
  }
  return gateway;
}

async function assertGateway(state) {
  const gateway = readGateway(state);
  await new Promise((resolve, reject) => {
    const req = http.get(
      {
        host: '127.0.0.1',
        port: gateway.port,
        path: `/__chromeless_cdp_health/${gateway.instance}`,
        timeout: 2000,
      },
      (res) => {
        res.resume();
        if (res.statusCode === 204) resolve();
        else reject(new Error('Gateway is unavailable or has changed'));
      },
    );
    req.on('timeout', () => req.destroy(new Error('Gateway timed out')));
    req.on('error', reject);
  });
}

function registerApp(state, id) {
  privateDirectory(state);
  const token = crypto.randomBytes(32).toString('hex');
  writePrivate(sessionPath(state, id), { id: validId(id), token });
  return token;
}

function revokeApp(state, id) {
  fs.rmSync(sessionPath(state, id), { force: true });
}

function listApps(state) {
  return fs
    .readdirSync(state)
    .flatMap((name) => {
      const match = /^app-([A-Za-z0-9][A-Za-z0-9._-]{0,127})\.json$/.exec(name);
      if (!match) return [];
      try {
        const session = readJson(sessionPath(state, match[1]));
        return session.id === match[1] && /^[a-f0-9]{64}$/.test(session.token) ? [session.id] : [];
      } catch {
        return [];
      }
    })
    .sort();
}

function appUrl(state, id) {
  const { port } = readGateway(state);
  const session = readJson(sessionPath(state, id));
  if (session.id !== id || !/^[a-f0-9]{64}$/.test(session.token))
    throw new Error('Invalid app registration');
  return `http://127.0.0.1:${port}/cdp/${encodeURIComponent(id)}/${session.token}`;
}

function readActivePort(profiles, id) {
  const text = fs.readFileSync(path.join(profiles, validId(id), 'DevToolsActivePort'), 'utf8');
  const [rawPort, browserPath] = text.trim().split(/\r?\n/);
  const port = Number(rawPort);
  if (
    !/^\d+$/.test(rawPort) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !wsPattern.test(browserPath || '')
  ) {
    throw new Error('Invalid DevToolsActivePort');
  }
  return { port, browserPath };
}

function fetchVersion(port) {
  return new Promise((resolve, reject) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: '/json/version', timeout: 2000 },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
          if (body.length > 65536) req.destroy(new Error('CDP response too large'));
        });
        res.on('error', reject);
        res.on('end', () => {
          try {
            if (res.statusCode !== 200) throw new Error('CDP discovery failed');
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('CDP discovery timed out')));
    req.on('error', reject);
  });
}

async function discover(profiles, id) {
  const active = readActivePort(profiles, id);
  const version = await fetchVersion(active.port);
  const endpoint = new URL(version.webSocketDebuggerUrl);
  if (
    endpoint.protocol !== 'ws:' ||
    endpoint.hostname !== '127.0.0.1' ||
    Number(endpoint.port) !== active.port ||
    endpoint.pathname !== active.browserPath ||
    endpoint.search ||
    endpoint.hash
  ) {
    throw new Error('CDP endpoint does not match the application profile');
  }
  return { ...active, version };
}

function authorized(req, state, port) {
  if (
    req.headers.host !== `127.0.0.1:${port}` ||
    Object.hasOwn(req.headers, 'origin') ||
    req.method !== 'GET'
  )
    return null;
  const match = /^\/cdp\/([A-Za-z0-9._-]+)\/([a-f0-9]{64})(\/.*)?$/.exec(req.url || '');
  if (!match) return null;
  try {
    const id = validId(match[1]);
    const session = readJson(sessionPath(state, id));
    if (
      session.id !== id ||
      typeof session.token !== 'string' ||
      !/^[a-f0-9]{64}$/.test(session.token)
    )
      return null;
    if (!crypto.timingSafeEqual(Buffer.from(session.token), Buffer.from(match[2]))) return null;
    return { id, token: match[2], suffix: match[3] || '' };
  } catch {
    return null;
  }
}

function createGateway({ state, profiles, instance }) {
  const sockets = new Set();
  const server = http.createServer(async (req, res) => {
    if (
      req.method === 'GET' &&
      !Object.hasOwn(req.headers, 'origin') &&
      req.headers.host === `127.0.0.1:${server.address().port}` &&
      req.url === `/__chromeless_cdp_health/${instance}`
    ) {
      res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
      return;
    }
    const auth = authorized(req, state, server.address().port);
    if (!auth || !['/json/version', '/json/version/'].includes(auth.suffix)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const active = await discover(profiles, auth.id);
      const ws = `ws://127.0.0.1:${server.address().port}/cdp/${auth.id}/${auth.token}${active.browserPath}`;
      const body = JSON.stringify({ ...active.version, webSocketDebuggerUrl: ws });
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Content-Length': Buffer.byteLength(body),
      });
      res.end(body);
    } catch {
      res.writeHead(503, { 'Cache-Control': 'no-store' }).end('Application CDP is unavailable');
    }
  });
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  server.on('upgrade', async (req, socket, head) => {
    socket.on('error', () => {});
    const auth = authorized(req, state, server.address().port);
    if (!auth) {
      socket.destroy();
      return;
    }
    try {
      const active = await discover(profiles, auth.id);
      // Recheck registration after asynchronous discovery so a revoked token cannot start a connection.
      if (!authorized(req, state, server.address().port) || auth.suffix !== active.browserPath) {
        socket.destroy();
        return;
      }
      const headers = { ...req.headers, host: `127.0.0.1:${active.port}` };
      const upstream = http.request({
        host: '127.0.0.1',
        port: active.port,
        path: active.browserPath,
        headers,
        timeout: 5000,
      });
      upstream.on('upgrade', (reply, upstreamSocket, upstreamHead) => {
        upstreamSocket.on('error', () => socket.destroy());
        const revocationTimer = setInterval(() => {
          if (!authorized(req, state, server.address().port)) socket.destroy();
        }, 250);
        revocationTimer.unref();
        socket.once('close', () => clearInterval(revocationTimer));
        const responseHeaders = [];
        for (let i = 0; i < reply.rawHeaders.length; i += 2)
          responseHeaders.push(`${reply.rawHeaders[i]}: ${reply.rawHeaders[i + 1]}`);
        socket.write(`HTTP/1.1 101 Switching Protocols\r\n${responseHeaders.join('\r\n')}\r\n\r\n`);
        if (head.length) upstreamSocket.write(head);
        if (upstreamHead.length) socket.write(upstreamHead);
        socket.pipe(upstreamSocket).pipe(socket);
        socket.on('close', () => upstreamSocket.destroy());
        upstreamSocket.on('close', () => socket.destroy());
      });
      upstream.on('response', (reply) => {
        reply.resume();
        socket.destroy();
      });
      upstream.on('timeout', () => upstream.destroy());
      upstream.on('error', () => socket.destroy());
      socket.on('close', () => upstream.destroy());
      upstream.end();
    } catch {
      socket.destroy();
    }
  });
  server.destroyConnections = () => {
    for (const socket of sockets) socket.destroy();
  };
  return server;
}

async function serve({ state, profiles, port = 0 }) {
  privateDirectory(state);
  const lock = path.join(state, 'gateway.lock');
  let lockFd;
  try {
    lockFd = fs.openSync(lock, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST')
      throw new Error(
        `Gateway lock exists: ${lock}. Check for a running gateway before removing it.`,
      );
    throw error;
  }
  try {
    fs.writeFileSync(lockFd, JSON.stringify({ pid: process.pid }));
  } catch (error) {
    fs.closeSync(lockFd);
    fs.rmSync(lock, { force: true });
    throw error;
  }
  const instance = crypto.randomBytes(32).toString('hex');
  const server = createGateway({ state, profiles, instance });
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    server.destroyConnections();
    try {
      fs.rmSync(path.join(state, 'gateway.json'), { force: true });
    } finally {
      fs.closeSync(lockFd);
      fs.rmSync(lock, { force: true });
    }
  };
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', resolve);
    });
    // A new gateway instance requires fresh, explicit app registrations.
    for (const name of fs.readdirSync(state)) {
      if (/^app-[A-Za-z0-9][A-Za-z0-9._-]{0,127}\.json$/.test(name)) {
        fs.rmSync(path.join(state, name), { force: true });
      }
    }
    writePrivate(path.join(state, 'gateway.json'), {
      port: server.address().port,
      pid: process.pid,
      instance,
    });
    server.once('close', cleanup);
    return { server, cleanup };
  } catch (error) {
    server.destroyConnections();
    server.close();
    cleanup();
    throw error;
  }
}

async function waitForApp(profiles, id) {
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    try {
      return await discover(profiles, id);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error('CDP did not become available. Close the app completely and retry.');
}

function appMetadata(appPath) {
  const info = readJson(
    path.join(appPath, 'Contents', 'Resources', 'app.asar.unpacked', 'build', 'app.json'),
  );
  validId(info.id);
  if (!['chrome', 'chrome/tabs', 'chromium', 'chromium/tabs'].includes(info.engine))
    throw new Error('A Google Chrome or Chromium app is required');
  return info;
}

function restoreMarkerPath(profiles, id) {
  const profile = path.join(profiles, validId(id));
  const stat = fs.lstatSync(profile);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    (process.getuid && stat.uid !== process.getuid())
  ) {
    throw new Error('The app profile must be a directory owned by the current user');
  }
  return path.join(profile, '.chromeless-restore-session');
}

function sessionRestoreEnabled(profiles, id) {
  try {
    const marker = restoreMarkerPath(profiles, id);
    const stat = fs.lstatSync(marker);
    if (
      !stat.isFile() ||
      stat.isSymbolicLink() ||
      (process.getuid && stat.uid !== process.getuid())
    ) {
      throw new Error('Invalid session restore setting');
    }
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

function setSessionRestore(profiles, id, enabled) {
  const marker = restoreMarkerPath(profiles, id);
  if (!enabled) {
    fs.rmSync(marker, { force: true });
    return;
  }
  try {
    fs.writeFileSync(marker, '', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    sessionRestoreEnabled(profiles, id);
  }
}

function sessionRestoreCommand(rest, config) {
  const [action, appName] = rest;
  if (rest.length !== 2 || !['enable', 'disable', 'status'].includes(action)) {
    throw new Error('Usage: session-restore <enable|disable|status> <app.app>');
  }
  const { id } = appMetadata(path.resolve(appName));
  if (action !== 'status') setSessionRestore(config.profiles, id, action === 'enable');
  console.log(
    `Session restore: ${sessionRestoreEnabled(config.profiles, id) ? 'enabled' : 'disabled'}`,
  );
}

async function serveCommand(rest, config) {
  if (rest.length > 1 || (rest.length && (!/^\d+$/.test(rest[0]) || Number(rest[0]) > 65535)))
    throw new Error('Usage: serve [port]');
  const { server } = await serve({ ...config, port: rest.length ? Number(rest[0]) : 0 });
  console.log(`CDP gateway listening on 127.0.0.1:${server.address().port}; press Ctrl-C to stop.`);
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => {
      server.destroyConnections();
      server.close();
    });
}

async function openForCdp(appName, config) {
  await assertGateway(config.state);
  const appPath = path.resolve(appName);
  const info = appMetadata(appPath);
  const args = ['-n', appPath, '--args', '--remote-debugging-port=0'];
  if (sessionRestoreEnabled(config.profiles, info.id)) args.push('--restore-last-session');
  const result = spawnSync('open', args, {
    encoding: 'utf8',
  });
  if (result.error || result.status !== 0)
    throw new Error(`Unable to open application: ${result.error?.message || result.stderr}`);
  await waitForApp(config.profiles, info.id);
  registerApp(config.state, info.id);
  return appUrl(config.state, info.id);
}

async function openCommand(appName, config) {
  console.log(await openForCdp(appName, config));
}

async function enableCommand(id, config) {
  await assertGateway(config.state);
  await discover(config.profiles, id);
  registerApp(config.state, id);
  console.log(appUrl(config.state, id));
}

async function main(args = process.argv.slice(2), config = defaults) {
  const [command, ...rest] = args;
  if (command === 'serve') return serveCommand(rest, config);
  if (command === 'session-restore') return sessionRestoreCommand(rest, config);
  if (command === 'list' && rest.length === 0) {
    await assertGateway(config.state);
    for (const id of listApps(config.state)) console.log(id);
    return;
  }
  if (rest.length !== 1) throw new Error('Expected one application argument');
  if (command === 'open') return openCommand(rest[0], config);
  if (command === 'enable') return enableCommand(rest[0], config);
  if (command === 'url') {
    await assertGateway(config.state);
    return console.log(appUrl(config.state, rest[0]));
  }
  if (command === 'disable') return revokeApp(config.state, rest[0]);
  throw new Error(
    'Usage: chromeless-cdp.cjs serve [port] | open <app.app> | session-restore <enable|disable|status> <app.app> | enable <app-id> | list | url <app-id> | disable <app-id>',
  );
}

if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = {
  appMetadata,
  appUrl,
  assertGateway,
  authorized,
  createGateway,
  discover,
  listApps,
  main,
  openForCdp,
  readActivePort,
  registerApp,
  revokeApp,
  sessionRestoreEnabled,
  setSessionRestore,
  serve,
  validId,
};
