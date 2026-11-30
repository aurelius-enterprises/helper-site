import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

// Minimal D1 shim over node:sqlite.
export function makeDB() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  return {
    raw: db,
    prepare(sql) {
      const st = db.prepare(sql);
      let args = [];
      const o = {
        bind(...a) { args = a; return o; },
        async first() { return st.get(...args) ?? null; },
        async all() { return { results: st.all(...args) }; },
        async run() { const r = st.run(...args); return { success: true, meta: { changes: r.changes } }; },
      };
      return o;
    },
  };
}

export function makeEnv(extra = {}) {
  return { DB: makeDB(), SITE_URL: 'https://example.test', TURNSTILE_BYPASS: '1', IP_SALT: 'test-salt', ...extra };
}

export function post(url, body, { ip = '1.1.1.1', headers = {} } = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip, ...headers },
    body: JSON.stringify(body),
  });
}

export const good = (o = {}) => ({ email: 'A@Example.com', platform: 'ios', adult_us: true, ...o });
