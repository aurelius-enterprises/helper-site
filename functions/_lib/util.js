export function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export function redirect(url, status = 302) {
  return new Response(null, { status, headers: { location: url, 'cache-control': 'no-store' } });
}

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function token(bytes = 24) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function referralCode() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const a = crypto.getRandomValues(new Uint8Array(8));
  return [...a].map((b) => alphabet[b % alphabet.length]).join('');
}

export function clientIp(request) {
  return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || '0.0.0.0';
}

export async function ipHash(request, env) {
  return (await sha256Hex(`${env.IP_SALT || 'helper'}|${clientIp(request)}`)).slice(0, 32);
}

export function siteUrl(env, request) {
  return (env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');
}

// Accepts JSON or form bodies; returns a plain object (or null if unparseable).
export async function readBody(request) {
  const ct = request.headers.get('content-type') || '';
  try {
    if (ct.includes('application/json')) {
      const b = await request.json();
      return b && typeof b === 'object' ? b : null;
    }
    const fd = await request.formData();
    const o = {};
    for (const [k, v] of fd.entries()) o[k] = typeof v === 'string' ? v : '';
    return o;
  } catch {
    return null;
  }
}
