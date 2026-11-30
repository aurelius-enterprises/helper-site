// Verifies a Turnstile token. Injectable: set env.TURNSTILE_VERIFIER = async (token, ip) => boolean
// (tests do). TURNSTILE_BYPASS === '1' skips the check (local dev/tests only, never set in production).
// Otherwise a missing secret fails closed.
export async function verifyTurnstile(env, tokenValue, ip) {
  if (typeof env.TURNSTILE_VERIFIER === 'function') return !!(await env.TURNSTILE_VERIFIER(tokenValue, ip));
  if (env.TURNSTILE_BYPASS === '1') return true;
  if (!env.TURNSTILE_SECRET || !tokenValue) return false;
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(tokenValue) });
    if (ip) body.set('remoteip', ip);
    const r = await (env.__fetch || fetch)('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const j = await r.json();
    return j.success === true;
  } catch {
    return false;
  }
}
