import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, post, good } from './helpers.js';
import { onRequestPost as waitlist } from '../functions/api/waitlist.js';
import { onRequestPost as contact } from '../functions/api/contact.js';
import { onRequestGet as confirmPage, onRequestPost as confirm } from '../functions/api/confirm.js';
import { onRequestGet as unsubPage, onRequestPost as unsub } from '../functions/api/unsubscribe.js';
import { onRequestGet as adminPage } from '../functions/admin/index.js';
import { onRequestGet as adminCsv } from '../functions/admin/export.csv.js';

const W = 'https://example.test/api/waitlist';
const call = async (fn, env, req) => { const r = await fn({ request: req, env }); return r; };
const j = async (r) => r.json();

test('validation errors', async () => {
  const env = makeEnv();
  for (const bad of [{}, good({ email: 'nope' }), good({ platform: 'windows' }), good({ adult_us: false })]) {
    const r = await call(waitlist, env, post(W, bad));
    assert.equal(r.status, 400);
    assert.equal((await j(r)).error, 'validation');
  }
});

test('signup stores lowercase email, pending without RESEND_API_KEY, place 1', async () => {
  const env = makeEnv();
  const r = await call(waitlist, env, post(W, good()));
  const b = await j(r);
  assert.equal(r.status, 200);
  assert.deepEqual(b, { ok: true, status: 'check_your_email' });
  assert.match(env.DB.raw.prepare('SELECT referral_code c FROM waitlist').get().c, /^[a-z0-9]{8}$/);
  assert.equal(env.DB.raw.prepare('SELECT email FROM waitlist').get().email, 'a@example.com');
});

test('mail sent via Resend with confirm and unsubscribe links', async () => {
  const calls = [];
  const env = makeEnv({ RESEND_API_KEY: 'k', __fetch: async (u, o) => { calls.push([u, JSON.parse(o.body)]); return { ok: true }; } });
  const b = await j(await call(waitlist, env, post(W, good())));
  assert.equal(b.status, 'check_your_email');
  assert.match(calls[0][1].text, /\/api\/confirm\?t=/);
  assert.match(calls[0][1].text, /\/api\/unsubscribe\?t=/);
});

test('dedupe: same email gives one row; resend only while unconfirmed', async () => {
  const calls = [];
  const env = makeEnv({ RESEND_API_KEY: 'k', __fetch: async () => { calls.push(1); return { ok: true }; } });
  await call(waitlist, env, post(W, good()));
  const r2 = await j(await call(waitlist, env, post(W, good({ email: 'a@example.com' }))));
  assert.deepEqual(r2, { ok: true, status: 'check_your_email' });
  assert.equal(calls.length, 2);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM waitlist').get().n, 1);
  env.DB.raw.exec("UPDATE waitlist SET confirmed_at = 'x'");
  await call(waitlist, env, post(W, good()));
  assert.equal(calls.length, 2);
});

test('rate limit trips on the 6th request from one IP', async () => {
  const env = makeEnv();
  let last;
  for (let i = 0; i < 6; i++) last = await call(waitlist, env, post(W, good({ email: `u${i}@example.com` })));
  assert.equal(last.status, 429);
  const other = await call(waitlist, env, post(W, good({ email: 'z@example.com' }), { ip: '9.9.9.9' }));
  assert.equal(other.status, 200);
});

test('wtp accepted and rejected; founding flag stored', async () => {
  const env = makeEnv();
  for (const w of ['no', '5', '10', '15+']) {
    const r = await call(waitlist, env, post(W, good({ email: `w${w.replace('+', 'p')}@example.com`, wtp: w, founding: true }), { ip: `2.2.2.${w.length}${w[0] === '1' ? w.length : 0}` }));
    assert.equal(r.status, 200, w);
  }
  const rows = env.DB.raw.prepare('SELECT wtp, founding_reserved f FROM waitlist ORDER BY id').all();
  assert.deepEqual(rows.map((r) => r.wtp), ['no', '5', '10', '15+']);
  assert.ok(rows.every((r) => r.f === 1));
  const bad = await call(waitlist, env, post(W, good({ email: 'q@example.com', wtp: '20' }), { ip: '3.3.3.3' }));
  assert.equal(bad.status, 400);
});

test('turnstile failure rejected; injectable verifier', async () => {
  const env = makeEnv({ TURNSTILE_BYPASS: '0', TURNSTILE_VERIFIER: async (t) => t === 'ok' });
  assert.equal((await call(waitlist, env, post(W, good({ 'cf-turnstile-response': 'bad' })))).status, 403);
  assert.equal((await call(waitlist, env, post(W, good({ 'cf-turnstile-response': 'ok' })))).status, 200);
  const closed = makeEnv({ TURNSTILE_BYPASS: '0' });
  assert.equal((await call(waitlist, closed, post(W, good()))).status, 403);
});

test('referral code recorded; confirm sets place and redirects; unsubscribe hard deletes', async () => {
  const env = makeEnv();
  await call(waitlist, env, post(W, good({ email: 'a@example.com' })));
  const code = env.DB.raw.prepare('SELECT referral_code c FROM waitlist WHERE id = 1').get().c;
  await call(waitlist, env, post(W, good({ email: 'b@example.com', ref: code }), { ip: '4.4.4.4' }));
  const rows = env.DB.raw.prepare('SELECT * FROM waitlist ORDER BY id').all();
  assert.equal(rows[1].referred_by, code);
  const cp = await call(confirmPage, env, new Request(`https://example.test/api/confirm?t=${rows[1].confirm_token}`));
  assert.equal(cp.status, 200);
  assert.ok(!env.DB.raw.prepare('SELECT confirmed_at c FROM waitlist WHERE id = 2').get().c, 'GET must not confirm');
  const c = await call(confirm, env, new Request('https://example.test/api/confirm', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `t=${rows[1].confirm_token}` }));
  assert.equal(c.status, 303);
  assert.equal(c.headers.get('location'), `/confirmed?code=${rows[1].referral_code}`);
  assert.ok(env.DB.raw.prepare('SELECT confirmed_at c FROM waitlist WHERE id = 2').get().c);
  const bad = await call(confirm, env, new Request('https://example.test/api/confirm?t=zzz', { method: 'POST' }));
  assert.match(bad.headers.get('location'), /invalid/);
  const page = await call(unsubPage, env, new Request(`https://example.test/api/unsubscribe?t=${rows[1].unsub_token}`));
  assert.equal(page.status, 200);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM waitlist').get().n, 2, 'GET must not delete');
  const u = await call(unsub, env, new Request('https://example.test/api/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `t=${rows[1].unsub_token}` }));
  assert.equal(u.headers.get('location'), '/unsubscribed');
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM waitlist').get().n, 1);
});

test('contact: validates, stores, degrades to saved, forwards when bound', async () => {
  const env = makeEnv();
  const C = 'https://example.test/api/contact';
  assert.equal((await call(contact, env, post(C, { name: '', email: 'x', message: '' }))).status, 400);
  const r = await j(await call(contact, env, post(C, { name: 'N', email: 'n@example.com', message: 'hello there' })));
  assert.deepEqual(r, { ok: true, status: 'saved' });
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM contact_messages').get().n, 1);
  const sent = [];
  const env2 = makeEnv({ CONTACT_DEST: 'me@example.com', CONTACT_EMAIL: { send: async (m) => sent.push(m) }, __EmailMessage: class { constructor(f, t, raw) { Object.assign(this, { f, t, raw }); } } });
  const r2 = await j(await call(contact, env2, post(C, { name: 'N\r\nBcc: x', email: 'n@example.com', message: 'hello there' })));
  assert.equal(r2.status, 'sent');
  assert.ok(!/\r\nBcc:/.test(sent[0].raw.split('\r\n\r\n')[0]));
});

async function jwtSetup(over = {}) {
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
  const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const domain = 'team.cloudflareaccess.com';
  const claims = { aud: ['AUD1'], iss: `https://${domain}`, exp: Math.floor(Date.now() / 1000) + 600, ...over };
  const head = b64({ alg: 'RS256', kid: 'k1' });
  const signed = `${head}.${b64(claims)}`;
  const sig = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(signed))).toString('base64url');
  return { jwt: `${signed}.${sig}`, access: { ACCESS_TEAM_DOMAIN: domain, ACCESS_AUD: 'AUD1', __fetch: async () => ({ ok: true, json: async () => ({ keys: [jwk] }) }) } };
}

test('admin auth verifies the Access JWT and fails closed', async () => {
  const { accessOk } = await import('../functions/admin/_auth.js');
  const req = (jwt) => new Request('https://example.test/admin', { headers: jwt ? { 'cf-access-jwt-assertion': jwt } : {} });
  const g = await jwtSetup();
  assert.equal(await accessOk(req(g.jwt), g.access), true);
  assert.equal(await accessOk(req(null), g.access), false);
  assert.equal(await accessOk(req(g.jwt), { ...g.access, ACCESS_AUD: 'other' }), false, 'wrong aud');
  assert.equal(await accessOk(req(g.jwt), { ACCESS_TEAM_DOMAIN: g.access.ACCESS_TEAM_DOMAIN, __fetch: g.access.__fetch }), false, 'no aud configured');
  assert.equal(await accessOk(req(g.jwt), {}), false, 'unconfigured');
  const parts = g.jwt.split('.'); parts[1] = Buffer.from(JSON.stringify({ aud: ['AUD1'], iss: `https://${g.access.ACCESS_TEAM_DOMAIN}`, exp: 9999999999, x: 1 })).toString('base64url');
  assert.equal(await accessOk(req(parts.join('.')), g.access), false, 'tampered');
  const old = await jwtSetup({ exp: 1 });
  assert.equal(await accessOk(req(old.jwt), old.access), false, 'expired');
  const badIss = await jwtSetup({ iss: 'https://evil.example' });
  assert.equal(await accessOk(req(badIss.jwt), badIss.access), false, 'iss');
});

test('rate limit window resets and counts atomically', async () => {
  const { rateLimit } = await import('../functions/_lib/ratelimit.js');
  const env = makeEnv();
  for (let i = 0; i < 3; i++) assert.equal(await rateLimit(env, 'k', 3, 60, 1000000), true);
  assert.equal(await rateLimit(env, 'k', 3, 60, 1000000), false);
  assert.equal(await rateLimit(env, 'k', 3, 60, 1000000 + 61000), true);
});

test('missing IP_SALT refuses to store signups', async () => {
  const env = makeEnv({ IP_SALT: '' });
  const r = await call(waitlist, env, post(W, good()));
  assert.equal(r.status, 500);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM waitlist').get().n, 0);
});

test('admin: 403 without Access header, aggregates with it, csv escapes', async () => {
  const g = await jwtSetup();
  const env = makeEnv(g.access);
  const url = 'https://example.test/admin';
  assert.equal((await call(adminPage, env, new Request(url))).status, 403);
  assert.equal((await call(adminCsv, env, new Request(url + '/export.csv'))).status, 403);
  await call(waitlist, env, post(W, good({ email: 'a@example.com', founding: true, wtp: '10', source: '<script>' })));
  const rc = env.DB.raw.prepare('SELECT referral_code c FROM waitlist WHERE id = 1').get().c;
  await call(waitlist, env, post(W, good({ email: '+b@example.com', platform: 'android', ref: rc }), { ip: '5.5.5.5' }));
  const h = { 'cf-access-jwt-assertion': g.jwt };
  const page = await (await call(adminPage, env, new Request(url, { headers: h }))).text();
  assert.match(page, /Total signups: <b>2<\/b>/);
  assert.match(page, /Referral rate: <b>50\.0%<\/b>/);
  assert.match(page, /Founding reservations: <b>1<\/b>/);
  assert.ok(!page.includes('<script>'));
  assert.match(page, /&lt;script&gt;/);
  const csv = await (await call(adminCsv, env, new Request(url + '/export.csv', { headers: h }))).text();
  assert.match(csv, /"'\+b@example\.com"/);
  assert.ok(!/token/.test(csv.split('\n')[0]));
});
