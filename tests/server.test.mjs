// Runs the real server on an empty database and talks to it over HTTP.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const PORT = 18092;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA = mkdtempSync(join(tmpdir(), 'geekchores-'));
const PASSWORD = 'test-password-1';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000049454e44ae426082', 'hex');
let server, admin, kid, kidId;

async function call(method, path, { body, cookie, ip = '10.0.0.1', form } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'X-Forwarded-For': ip, ...(cookie && { Cookie: cookie }), ...(body && { 'Content-Type': 'application/json' }) },
    body: form ?? (body && (typeof body === 'string' ? body : JSON.stringify(body))),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, json, headers: res.headers, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}
const login = (body, ip) => call('POST', '/auth/login', { body, ip });

before(async () => {
  server = spawn(process.execPath, ['dist/server/src/index.js'], { env: { ...process.env, PORT, DATA_DIR: DATA }, stdio: 'inherit' });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`${BASE}/health`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  assert.equal((await call('POST', '/auth/setup', { body: { displayName: 'Parent', password: 'short' } })).status, 400);
  const setup = await call('POST', '/auth/setup', { body: { displayName: 'Parent', username: 'parent', password: PASSWORD } });
  assert.equal(setup.status, 201);
  admin = setup.cookie;
  kidId = (await call('POST', '/users', { cookie: admin, body: { displayName: 'Kiddo', role: 'kid', pin: '1234' } })).json.user.id;
  kid = (await login({ userId: kidId, pin: '1234' })).cookie;
});
after(() => { server.kill(); rmSync(DATA, { recursive: true, force: true }); });

test('setup cannot be run twice', async () => {
  assert.equal((await call('POST', '/auth/setup', { body: { displayName: 'Intruder', password: PASSWORD } })).status, 409);
});

test('every private route needs a sign-in', async () => {
  for (const p of ['/users', '/chores', '/chores/completions', '/shop', '/forge/status', '/admin/settings', '/admin/activity', '/uploads/x.jpg', '/auth/me']) {
    assert.equal((await call('GET', p)).status, 401, p);
  }
});

test('kids cannot use parent routes', async () => {
  for (const [m, p] of [['POST', '/users'], ['PUT', `/users/${kidId}`], ['DELETE', '/users/1'], ['POST', `/users/${kidId}/bonus`], ['POST', '/chores'],
    ['PUT', '/chores/1'], ['DELETE', '/chores/1'], ['POST', '/chores/completions/1/review'], ['POST', '/shop/rewards'], ['PUT', '/shop/rewards/1'],
    ['DELETE', '/shop/rewards/1'], ['POST', '/shop/redemptions/1/status'], ['PUT', '/admin/settings']]) {
    assert.equal((await call(m, p, { cookie: kid, body: {} })).status, 403, `${m} ${p}`);
  }
});

test('guessing a PIN is slowed down, even from many addresses', async () => {
  const id = (await call('POST', '/users', { cookie: admin, body: { displayName: 'Target', role: 'kid', pin: '4321' } })).json.user.id;
  for (let i = 0; i < 5; i++) assert.equal((await login({ userId: id, pin: '0000' }, `10.1.0.${i}`)).status, 401);
  const blocked = await login({ userId: id, pin: '4321' }, '10.1.0.99');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await login({ userId: kidId, pin: '1234' }, '10.1.0.99')).status, 200, 'other people can still sign in');
});

test('one address guessing across accounts is slowed down', async () => {
  for (let i = 0; i < 20; i++) assert.equal((await login({ username: `nobody${i}`, password: 'x' }, '10.2.0.1')).status, 401);
  assert.equal((await login({ username: 'parent', password: PASSWORD }, '10.2.0.1')).status, 429);
});

test('a new PIN signs out old devices', async () => {
  const id = (await call('POST', '/users', { cookie: admin, body: { displayName: 'Mover', role: 'kid', pin: '1111' } })).json.user.id;
  const old = (await login({ userId: id, pin: '1111' })).cookie;
  assert.equal((await call('GET', '/auth/me', { cookie: old })).status, 200);
  await call('PUT', `/users/${id}`, { cookie: admin, body: { pin: '2222' } });
  assert.equal((await call('GET', '/auth/me', { cookie: old })).status, 401);
  assert.equal((await call('GET', '/auth/me', { cookie: admin })).status, 200);
});

test('deleting a reward refunds waiting redemptions', async () => {
  const reward = (await call('POST', '/shop/rewards', { cookie: admin, body: { name: 'Movie night', price: 10 } })).json.reward.id;
  const credits = async () => (await call('GET', '/auth/me', { cookie: kid })).json.user.credits;
  const before = await credits();
  assert.equal((await call('POST', `/shop/rewards/${reward}/redeem`, { cookie: kid })).status, 201);
  assert.equal(await credits(), before - 10);
  await call('DELETE', `/shop/rewards/${reward}`, { cookie: admin });
  assert.equal(await credits(), before);
});

test('photos must be images, need a sign-in, and go away with the chore', async () => {
  const chore = (await call('POST', '/chores', { cookie: admin, body: { title: 'Photo chore', approvalMode: 'photo', assignedUserIds: [kidId] } })).json.chore.id;
  const send = (bytes) => {
    const form = new FormData();
    form.append('photo', new Blob([bytes], { type: 'image/png' }), 'p.png');
    return call('POST', `/chores/${chore}/complete`, { cookie: kid, form });
  };
  assert.equal((await send(Buffer.from('<script>alert(1)</script>'))).status, 400);
  assert.equal((await send(PNG)).status, 201);
  const url = (await call('GET', '/chores/completions', { cookie: kid })).json.completions[0].photoUrl.replace('/api', '');
  assert.equal((await call('GET', url)).status, 401);
  assert.equal((await call('GET', url, { cookie: kid })).status, 200);
  assert.equal(readdirSync(join(DATA, 'uploads')).length, 1);
  assert.equal((await call('POST', `/chores/${chore}/complete`, { cookie: kid })).status, 400, 'no double submission');
  await call('DELETE', `/chores/${chore}`, { cookie: admin });
  assert.equal(readdirSync(join(DATA, 'uploads')).length, 0);
});

test('errors do not reveal internals, and pages carry a content policy', async () => {
  const bad = await call('POST', '/auth/login', { body: '{"broken' });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.error, 'That request could not be read.');
  const wrongType = await call('POST', '/users', { cookie: admin, body: { displayName: 12345, role: 'kid' } });
  assert.equal(wrongType.json.error, 'Something went wrong on the server.');
  assert.match(bad.headers.get('content-security-policy'), /default-src 'self'/);
});
