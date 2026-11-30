// Fixed-window per-key limiter in D1. Key should already be route + hashed IP.
// Returns true if the request is allowed.
export async function rateLimit(env, key, limit = 5, windowSec = 600, now = Date.now()) {
  const nowSec = Math.floor(now / 1000);
  const row = await env.DB.prepare('SELECT window_start, count FROM rate_limits WHERE key = ?').bind(key).first();
  if (!row || nowSec - row.window_start >= windowSec) {
    await env.DB.prepare('INSERT OR REPLACE INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)').bind(key, nowSec).run();
    return true;
  }
  if (row.count >= limit) return false;
  await env.DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').bind(key).run();
  return true;
}
