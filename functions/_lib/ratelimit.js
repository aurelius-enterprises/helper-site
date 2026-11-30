// Fixed-window per-key limiter in D1, one atomic upsert. Key should already be route + hashed IP.
// Returns true if the request is allowed.
export async function rateLimit(env, key, limit = 5, windowSec = 600, now = Date.now()) {
  const nowSec = Math.floor(now / 1000);
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN ?2 - window_start >= ?3 THEN 1 ELSE count + 1 END,
       window_start = CASE WHEN ?2 - window_start >= ?3 THEN ?2 ELSE window_start END
     RETURNING count`,
  ).bind(key, nowSec, windowSec).first();
  return !!row && row.count <= limit;
}
