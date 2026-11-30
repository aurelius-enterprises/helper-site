// SECURITY: Cloudflare Access MUST protect /admin* and /api/admin* (Zero Trust > Access > Applications).
// Defence in depth: we also verify the Access JWT (RS256 signature, aud, iss, exp). Fails closed when
// ACCESS_TEAM_DOMAIN (e.g. myteam.cloudflareaccess.com) or ACCESS_AUD is not configured.
let keyCache = { domain: null, at: 0, keys: null };
const TTL_MS = 10 * 60 * 1000;

const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const parseJson = (s) => JSON.parse(new TextDecoder().decode(b64u(s)));

async function getKeys(env, domain, force = false) {
  if (!force && keyCache.domain === domain && keyCache.keys && Date.now() - keyCache.at < TTL_MS) return keyCache.keys;
  const f = env.__fetch || fetch;
  const res = await f(`https://${domain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error('certs fetch failed');
  const keys = (await res.json()).keys || [];
  keyCache = { domain, at: Date.now(), keys };
  return keys;
}

export async function accessOk(request, env = {}) {
  const domain = env.ACCESS_TEAM_DOMAIN, aud = env.ACCESS_AUD;
  if (!domain || !aud) { console.error('admin: ACCESS_TEAM_DOMAIN or ACCESS_AUD missing; denying'); return false; }
  const jwt = request.headers.get('cf-access-jwt-assertion');
  if (!jwt) return false;
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return false;
    const header = parseJson(parts[0]);
    const claims = parseJson(parts[1]);
    if (header.alg !== 'RS256' || !header.kid) return false;
    const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const verifyWith = async (keys) => {
      const jwk = keys.find((k) => k.kid === header.kid);
      if (!jwk) return false;
      const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(parts[2]), data);
    };
    // Cached keys first; on any failure refetch once (handles key rotation).
    if (!(await verifyWith(await getKeys(env, domain))) && !(await verifyWith(await getKeys(env, domain, true)))) return false;
    const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!auds.includes(aud)) return false;
    if (claims.iss !== `https://${domain}`) return false;
    if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) return false;
    return true;
  } catch (e) {
    console.error('admin: jwt verify failed', e && e.message);
    return false;
  }
}
export const forbidden = () => new Response('Forbidden', { status: 403, headers: { 'cache-control': 'no-store' } });
