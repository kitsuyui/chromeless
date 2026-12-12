/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const crypto = require('node:crypto');
const {
  appMetadata,
  appUrl,
  discover,
  listApps,
  registerApp,
  serve,
  sessionRestoreEnabled,
  setSessionRestore,
  validId,
} = require('./chromeless-cdp.cjs');

test('accepts only Chrome and Chromium app bundles in either window mode', (t) => {
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-metadata-'));
  t.after(() => fs.rmSync(app, { recursive: true, force: true }));
  const dir = path.join(app, 'Contents', 'Resources', 'app.asar.unpacked', 'build');
  fs.mkdirSync(dir, { recursive: true });
  const write = (engine) =>
    fs.writeFileSync(path.join(dir, 'app.json'), JSON.stringify({ id: 'mail', engine }));
  for (const engine of ['chrome', 'chrome/tabs', 'chromium', 'chromium/tabs']) {
    write(engine);
    assert.equal(appMetadata(app).engine, engine);
  }
  for (const engine of ['firefox/tabs', 'edge', 'chromeBeta', 'chrome/other', 'constructor']) {
    write(engine);
    assert.throws(() => appMetadata(app), /Google Chrome or Chromium/);
  }
});

const listen = (server) =>
  new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
const close = (server) => new Promise((resolve) => server.close(resolve));

function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    http
      .get(url, { headers }, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, body }));
      })
      .on('error', reject);
  });
}

function upgrade(url, extraHeaders = '') {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const socket = net.connect(Number(parsed.port), parsed.hostname);
    let response = '';
    socket.setTimeout(3000, () => socket.destroy(new Error('timeout')));
    socket.on('connect', () =>
      socket.write(
        `GET ${parsed.pathname} HTTP/1.1\r\nHost: ${parsed.host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n${extraHeaders}\r\n`,
      ),
    );
    socket.on('data', (chunk) => {
      response += chunk;
      if (response.includes('backend-ready')) socket.destroy();
    });
    socket.on('close', () => resolve(response));
    socket.on('error', (error) =>
      error.code === 'ECONNRESET' ? resolve(response) : reject(error),
    );
  });
}

function openUpgrade(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const socket = net.connect(Number(parsed.port), parsed.hostname);
    socket.on('error', reject);
    socket.on('connect', () =>
      socket.write(
        `GET ${parsed.pathname} HTTP/1.1\r\nHost: ${parsed.host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`,
      ),
    );
    socket.on('data', (chunk) => {
      if (chunk.toString().includes('backend-ready')) resolve(socket);
    });
  });
}

async function fakeBrowser(profiles, id) {
  const browserPath = `/devtools/browser/${id}-uuid`;
  const sockets = new Set();
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        Browser: id,
        webSocketDebuggerUrl: `ws://${req.headers.host}${browserPath}`,
      }),
    );
  });
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  server.destroyConnections = () => {
    for (const socket of sockets) socket.destroy();
  };
  server.on('upgrade', (req, socket) => {
    if (req.url !== browserPath) return socket.destroy();
    const accept = crypto
      .createHash('sha1')
      .update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Accept: ${accept}\r\n\r\nbackend-ready`,
    );
  });
  await listen(server);
  fs.mkdirSync(path.join(profiles, id), { recursive: true });
  fs.writeFileSync(
    path.join(profiles, id, 'DevToolsActivePort'),
    `${server.address().port}\n${browserPath}\n`,
  );
  return server;
}

test('one gateway routes two browser sessions and rejects unauthorized access', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-cdp-test-'));
  const state = path.join(root, 'state');
  const profiles = path.join(root, 'profiles');
  const browserA = await fakeBrowser(profiles, 'mail');
  const browserB = await fakeBrowser(profiles, 'calendar');
  const gateway = await serve({ state, profiles });
  try {
    const mailToken = registerApp(state, 'mail');
    registerApp(state, 'calendar');
    assert.deepEqual(listApps(state), ['calendar', 'mail']);
    const mail = appUrl(state, 'mail');
    const calendar = appUrl(state, 'calendar');
    assert.equal(new URL(mail).port, new URL(calendar).port);
    const mailVersion = await get(`${mail}/json/version/`);
    const calendarVersion = await get(`${calendar}/json/version/`);
    assert.equal(mailVersion.status, 200);
    assert.equal(JSON.parse(mailVersion.body).Browser, 'mail');
    assert.equal(JSON.parse(calendarVersion.body).Browser, 'calendar');
    const ws = JSON.parse(mailVersion.body).webSocketDebuggerUrl;
    assert.match(await upgrade(ws), /101 Switching Protocols[\s\S]*backend-ready/);
    assert.equal(
      (await get(`${mail}/json/version/`, { Origin: 'https://evil.example' })).status,
      404,
    );
    assert.equal((await get(`${mail}/json/version/`, { Origin: '' })).status, 404);
    assert.equal(await upgrade(ws, 'Origin: https://evil.example\r\n'), '');
    assert.equal(
      (await get(`${mail.replace(mailToken, '0'.repeat(64))}/json/version/`)).status,
      404,
    );
    assert.equal((await get(`${mail.replace('/mail/', '/calendar/')}/json/version/`)).status, 404);
    assert.equal((await get(`${mail}/json/version/`, { Host: 'evil.example' })).status, 404);
    const activeSocket = await openUpgrade(ws);
    const disconnected = new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('revocation did not close connection')),
        2000,
      );
      activeSocket.once('close', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    fs.rmSync(path.join(state, 'app-mail.json'));
    await disconnected;
    assert.deepEqual(listApps(state), ['calendar']);
    assert.equal((await get(`${mail}/json/version/`)).status, 404);
    assert.equal((await get(`${calendar}/json/version/`)).status, 200);
  } finally {
    gateway.server.destroyConnections();
    await close(gateway.server);
    browserA.destroyConnections();
    browserB.destroyConnections();
    await close(browserA);
    await close(browserB);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('rejects stale endpoint metadata and path traversal', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-cdp-test-'));
  const browser = await fakeBrowser(root, 'mail');
  try {
    fs.writeFileSync(
      path.join(root, 'mail', 'DevToolsActivePort'),
      `${browser.address().port}\n/devtools/browser/not-the-browser\n`,
    );
    await assert.rejects(discover(root, 'mail'), /does not match/);
    assert.throws(() => validId('../mail'));
    assert.throws(() => validId('..'));
  } finally {
    await close(browser);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('restart clears app grants and only one gateway owns a state directory', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-cdp-test-'));
  const state = path.join(root, 'state');
  const gateway = await serve({ state, profiles: root });
  try {
    registerApp(state, 'mail');
    await assert.rejects(serve({ state, profiles: root }), /Gateway lock exists/);
  } finally {
    gateway.server.destroyConnections();
    await close(gateway.server);
  }
  const next = await serve({ state, profiles: root });
  try {
    assert.throws(() => appUrl(state, 'mail'), /ENOENT/);
  } finally {
    next.server.destroyConnections();
    await close(next.server);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('an unavailable port does not leave a gateway lock behind', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-cdp-test-'));
  const state = path.join(root, 'state');
  const reservation = net.createServer();
  await listen(reservation);
  try {
    await assert.rejects(
      serve({ state, profiles: root, port: reservation.address().port }),
      /EADDRINUSE/,
    );
    assert.equal(fs.existsSync(path.join(state, 'gateway.lock')), false);
    assert.equal(fs.existsSync(path.join(state, 'gateway.json')), false);
  } finally {
    await close(reservation);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('session restore is opt-in, scoped to one app, and can be disabled', () => {
  const profiles = fs.mkdtempSync(path.join(os.tmpdir(), 'chromeless-session-setting-'));
  try {
    fs.mkdirSync(path.join(profiles, 'first'));
    fs.mkdirSync(path.join(profiles, 'second'));
    assert.equal(sessionRestoreEnabled(profiles, 'first'), false);
    assert.equal(sessionRestoreEnabled(profiles, 'second'), false);
    setSessionRestore(profiles, 'first', true);
    setSessionRestore(profiles, 'first', true);
    assert.equal(sessionRestoreEnabled(profiles, 'first'), true);
    assert.equal(sessionRestoreEnabled(profiles, 'second'), false);
    assert.equal(
      fs.statSync(path.join(profiles, 'first', '.chromeless-restore-session')).mode & 0o077,
      0,
    );
    setSessionRestore(profiles, 'first', false);
    assert.equal(sessionRestoreEnabled(profiles, 'first'), false);
    fs.symlinkSync(path.join(profiles, 'second'), path.join(profiles, 'link'));
    assert.throws(() => setSessionRestore(profiles, 'link', true), /directory owned/);
    assert.throws(() => setSessionRestore(profiles, '../outside', true), /Invalid application ID/);
  } finally {
    fs.rmSync(profiles, { recursive: true, force: true });
  }
});
