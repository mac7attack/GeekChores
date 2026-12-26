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
  for (const p of ['/users', '/chores', '/chores/completions', '/shop', '/forge/status', '/admin/settings', '/admin/activity', '/quests', '/allowance', '/arcade', '/uploads/x.jpg', '/auth/me']) {
    assert.equal((await call('GET', p)).status, 401, p);
  }
});

test('kids cannot use parent routes', async () => {
  for (const [m, p] of [['POST', '/users'], ['PUT', `/users/${kidId}`], ['DELETE', '/users/1'], ['POST', `/users/${kidId}/bonus`], ['POST', '/chores'],
    ['PUT', '/chores/1'], ['DELETE', '/chores/1'], ['POST', '/chores/completions/1/review'], ['POST', '/shop/rewards'], ['PUT', '/shop/rewards/1'],
    ['DELETE', '/shop/rewards/1'], ['POST', '/shop/redemptions/1/status'], ['PUT', '/admin/settings'], ['PUT', '/admin/family-code'],
    ['POST', '/quests'], ['DELETE', '/quests/1'], ['POST', `/allowance/${kidId}/pay`], ['DELETE', '/allowance/payouts/1'], ['DELETE', '/allowance/entries/1']]) {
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

const makeChore = async (body) => (await call('POST', '/chores', { cookie: admin, body: { approvalMode: 'none', assignedUserIds: [kidId], ...body } })).json.chore.id;
const newKid = async (displayName, pin) => {
  const id = (await call('POST', '/users', { cookie: admin, body: { displayName, role: 'kid', pin } })).json.user.id;
  return { id, cookie: (await login({ userId: id, pin }, '10.9.0.1')).cookie };
};
const allowance = async (cookie, id) => (await call('GET', '/allowance', { cookie })).json.allowance.find((a) => a.userId === id);

test('allowance: owed after approval, paid once, undone, and kept when the chore is deleted', async () => {
  const chore = await makeChore({ title: 'Paid chore', approvalMode: 'approval', allowanceCents: 150 });
  await call('POST', `/chores/${chore}/complete`, { cookie: kid });
  assert.equal((await allowance(kid, kidId)).owedCents, 0, 'nothing owed before approval');
  const waiting = (await call('GET', '/chores/completions', { cookie: admin })).json.completions.find((c) => c.choreId === chore);
  await call('POST', `/chores/completions/${waiting.id}/review`, { cookie: admin, body: { decision: 'approve' } });
  assert.equal((await allowance(kid, kidId)).owedCents, 150);

  await call('DELETE', `/chores/${chore}`, { cookie: admin });
  assert.equal((await allowance(admin, kidId)).owedCents, 150, 'still owed without the chore');

  assert.equal((await call('POST', `/allowance/${kidId}/pay`, { cookie: admin, body: { cents: 100 } })).status, 409, 'an outdated total is refused');
  assert.equal((await call('POST', `/allowance/${kidId}/pay`, { cookie: admin, body: { cents: 150 } })).status, 200);
  assert.equal((await call('POST', `/allowance/${kidId}/pay`, { cookie: admin, body: { cents: 150 } })).status, 409, 'not paid twice');
  const paid = await allowance(kid, kidId);
  assert.deepEqual([paid.owedCents, paid.payouts[0].cents, paid.payouts[0].paidBy], [0, 150, 'Parent']);

  await call('DELETE', `/allowance/payouts/${paid.payouts[0].id}`, { cookie: admin });
  const undone = await allowance(admin, kidId);
  assert.deepEqual([undone.owedCents, undone.payouts.length], [150, 0]);
  await call('DELETE', `/allowance/entries/${undone.entries[0].id}`, { cookie: admin });
  assert.equal((await allowance(admin, kidId)).owedCents, 0);
});

test('allowance: kids see only their own, amounts stay out of the shared log, and adults earn none', async () => {
  const other = await newKid('Second', '2468');
  const chore = await makeChore({ title: 'Everyone chore', assignmentType: 'family', allowanceCents: 75, assignedUserIds: [1, kidId, other.id] });
  await call('POST', `/chores/${chore}/complete`, { cookie: kid });
  await call('POST', `/chores/${chore}/complete`, { cookie: other.cookie });
  assert.equal((await allowance(kid, kidId)).owedCents, 0, 'a family chore pays when everyone is done');
  await call('POST', `/chores/${chore}/complete`, { cookie: admin });
  assert.equal((await allowance(kid, kidId)).owedCents, 75);
  assert.equal((await allowance(admin, other.id)).owedCents, 75);
  assert.equal(await allowance(admin, 1), undefined);
  assert.deepEqual((await call('GET', '/allowance', { cookie: kid })).json.allowance.map((a) => a.userId), [kidId]);
  const log = (await call('GET', '/admin/activity', { cookie: kid })).json.activity.map((a) => a.message).join();
  assert.doesNotMatch(log, /\$|allowance/i);
});

test('allowance amounts are kept within limits', async () => {
  const id = await makeChore({ title: 'Limits', allowanceCents: 999999 });
  const read = async () => (await call('GET', '/chores', { cookie: admin })).json.chores.find((c) => c.id === id).allowanceCents;
  assert.equal(await read(), 10000);
  await call('PUT', `/chores/${id}`, { cookie: admin, body: { allowanceCents: -5 } });
  assert.equal(await read(), 0);
  await call('PUT', `/chores/${id}`, { cookie: admin, body: { allowanceCents: 50 } });
  await call('PUT', `/chores/${id}`, { cookie: admin, body: { title: 'Renamed' } });
  assert.equal(await read(), 50, 'other edits leave it alone');
});

test('a family quest counts everyone and pays once', async () => {
  const start = (await call('GET', '/quests', { cookie: kid })).json.quests.length;
  const made = await call('POST', '/quests', { cookie: admin, body: { title: 'Team week', target: 500, days: 7, xpReward: 10, creditReward: 5, prize: 'Pizza' } });
  assert.equal(made.status, 201);
  const already = made.json.quests[0].progress;
  assert.equal(made.json.quests.length, start + 1);
  await call('DELETE', `/quests/${made.json.quests[0].id}`, { cookie: admin });

  const quest = (await call('POST', '/quests', { cookie: admin, body: { title: 'Two more', target: already + 2, days: 1, xpReward: 10, creditReward: 5 } })).json.quests[0];
  const [a, b, c] = [await makeChore({ title: 'Quest one', creditReward: 0 }), await makeChore({ title: 'Quest two', creditReward: 0 }), await makeChore({ title: 'Quest three', creditReward: 0 })];
  const credits = async () => (await call('GET', '/auth/me', { cookie: admin })).json.user.credits;
  const before = await credits();
  assert.deepEqual((await call('POST', `/chores/${a}/complete`, { cookie: kid })).json.bonuses, []);
  assert.match((await call('POST', `/chores/${b}/complete`, { cookie: kid })).json.bonuses[0], /Two more/);
  await call('POST', `/chores/${c}/complete`, { cookie: kid });
  assert.equal(await credits(), before + 5, 'people who did not finish the last chore are paid too, once');
  const after = (await call('GET', '/quests', { cookie: kid })).json.quests.find((q) => q.id === quest.id);
  assert.equal(after.status, 'complete');
  assert.ok(after.contributions.some((p) => p.userId === kidId && p.count >= 2));
});

test('arcade plays come from chores, and scores are checked', async () => {
  const player = await newKid('Player', '1357');
  const start = (game = 'memory') => call('POST', '/arcade/start', { cookie: player.cookie, body: { game } });
  assert.equal((await start()).status, 403);
  const chore = await makeChore({ title: 'Earn plays', approvalMode: 'approval', assignedUserIds: [player.id] });
  await call('POST', `/chores/${chore}/complete`, { cookie: player.cookie });
  assert.equal((await start('constructor')).status, 400);
  const play = await start();
  assert.deepEqual([play.status, play.json.playsLeft], [201, 1]);
  assert.equal((await call('POST', '/arcade/finish', { cookie: kid, body: { playId: play.json.playId, score: 5 } })).status, 404, 'not someone else\'s game');
  const end = await call('POST', '/arcade/finish', { cookie: player.cookie, body: { playId: play.json.playId, score: 1e9 } });
  assert.deepEqual([end.json.score, end.json.personalBest], [1000, true]);
  assert.equal((await call('POST', '/arcade/finish', { cookie: player.cookie, body: { playId: play.json.playId, score: 7 } })).status, 404, 'a game ends once');
  await start();
  assert.equal((await start()).status, 403);
});

test('a finished chore starts a streak', async () => {
  const p = await newKid('Streaker', '8642');
  const streak = async () => (await call('GET', '/auth/me', { cookie: p.cookie })).json.user.streak;
  assert.deepEqual(await streak(), { current: 0, best: 0, doneToday: false, restDayLeft: true, next: { days: 3, credits: 10 } });
  await call('POST', `/chores/${await makeChore({ title: 'Streak chore', assignedUserIds: [p.id] })}/complete`, { cookie: p.cookie });
  const now = await streak();
  assert.deepEqual([now.current, now.best, now.doneToday], [1, 1, true]);
});

// Last, because setting the code signs everyone else out.
test('the family code hides names until a device has entered it', async () => {
  const setCode = (code, cookie) => call('PUT', '/admin/family-code', { cookie, body: { code } });
  const pair = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).find((c) => c.startsWith('geekchores_device='));
  const status = async (cookie) => (await call('GET', '/auth/status', { cookie })).json;
  const open = await newKid('No Pin', undefined);
  assert.equal((await call('GET', '/auth/roster')).status, 200, 'open while no code is set');
  assert.equal((await status()).needsFamilyCode, false);
  for (const bad of ['abc', ' a b c ', 'x'.repeat(65), 5, undefined]) assert.equal((await setCode(bad, admin)).status, 400);

  const saved = await setCode('Purple Otter 7', admin);
  assert.equal(saved.status, 200);
  assert.ok(pair(saved), "the parent's own browser is trusted");
  assert.match(saved.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await call('GET', '/auth/me', { cookie: admin })).status, 200);
  assert.equal((await call('GET', '/auth/me', { cookie: kid })).status, 401, 'others are signed out');

  const stranger = await status();
  assert.equal(stranger.needsFamilyCode, true);
  assert.equal(stranger.householdName, '');
  assert.equal((await call('GET', '/auth/roster')).status, 401);
  assert.equal((await call('GET', '/auth/roster', { cookie: 'geekchores_device=made-up' })).status, 401);
  const refused = await Promise.all([
    login({ userId: open.id }, '10.5.0.1'), login({ username: 'nopin' }, '10.5.0.2'),
    login({ userId: 1, password: PASSWORD }, '10.5.0.3'), login({ username: 'nobody', password: 'x' }, '10.5.0.4'),
    login({ username: 'parent', password: 'x' }, '10.5.0.5'),
  ]);
  for (const r of refused) assert.deepEqual([r.status, r.json.error], [401, 'That username or password is not right.']);

  const enter = (code, ip) => call('POST', '/auth/family-code', { body: { code }, ip });
  assert.equal((await enter('wrong code', '10.6.0.1')).status, 401);
  const tablet = pair(await enter(' purple otter7', '10.6.0.1'));
  assert.equal((await call('GET', '/auth/roster', { cookie: tablet })).status, 200);
  assert.equal((await status(tablet)).needsFamilyCode, false);
  assert.equal((await call('POST', '/auth/login', { cookie: tablet, body: { userId: open.id } })).status, 200, 'a kid just taps');

  const parent = await login({ username: 'parent', password: PASSWORD }, '10.6.0.2');
  assert.equal(parent.status, 200, 'a parent who forgot the code can get in');
  assert.equal((await call('GET', '/auth/roster', { cookie: pair(parent) })).status, 200);

  for (let i = 0; i < 5; i++) assert.equal((await enter(`guess ${i}`, `10.7.0.${i}`)).status, 401);
  assert.equal((await enter('purple otter 7', '10.7.0.99')).status, 429, 'guessing is slowed down');

  await setCode('Another code 9', admin);
  assert.equal((await call('GET', '/auth/roster', { cookie: tablet })).status, 401, 'a new code locks old devices');
  assert.equal((await setCode(null, admin)).status, 200);
  assert.equal((await call('GET', '/auth/roster')).status, 200);
});
