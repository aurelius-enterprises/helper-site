import { json, readBody, ipHash, clientIp } from '../_lib/util.js';
import { validateContact } from '../_lib/validate.js';
import { verifyTurnstile } from '../_lib/turnstile.js';
import { rateLimit } from '../_lib/ratelimit.js';

const clean = (s) => String(s).replace(/[\r\n]+/g, ' ');

async function forward(env, v) {
  if (!env.CONTACT_EMAIL || !env.CONTACT_DEST) return false;
  try {
    let EmailMessage = env.__EmailMessage;
    if (!EmailMessage) ({ EmailMessage } = await import('cloudflare:email'));
    const from = String(env.FROM_EMAIL || '').match(/<([^>]+)>/)?.[1] || env.FROM_EMAIL || env.CONTACT_DEST;
    const raw = [
      `From: ${from}`,
      `To: ${env.CONTACT_DEST}`,
      `Reply-To: ${clean(v.email)}`,
      `Subject: Helper contact form: ${clean(v.name)}`.slice(0, 200),
      `Message-ID: <${crypto.randomUUID()}@helper-site>`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      `From: ${clean(v.name)} <${clean(v.email)}>`,
      '',
      v.message,
    ].join('\r\n');
    await env.CONTACT_EMAIL.send(new EmailMessage(from, env.CONTACT_DEST, raw));
    return true;
  } catch (e) {
    console.log(`[contact] forward failed: ${e && e.message}`);
    return false;
  }
}

export async function onRequestPost({ request, env }) {
  const body = await readBody(request);
  if (!body) return json({ ok: false, error: 'bad_request' }, 400);
  const { errors, value: v } = validateContact(body);
  if (Object.keys(errors).length) return json({ ok: false, error: 'validation', fields: errors }, 400);
  const hash = await ipHash(request, env);
  if (!hash) return json({ ok: false, error: 'server_config' }, 500);
  if (!(await rateLimit(env, `contact:${hash}`, 5, 600))) return json({ ok: false, error: 'rate_limited' }, 429);
  if (!(await verifyTurnstile(env, v.turnstile, clientIp(request)))) return json({ ok: false, error: 'turnstile' }, 403);

  await env.DB.prepare('INSERT INTO contact_messages (name, email, message, created_at, ip_hash) VALUES (?, ?, ?, ?, ?)')
    .bind(v.name, v.email, v.message, new Date().toISOString(), hash).run();
  const sent = await forward(env, v);
  if (!sent) console.log('[contact] stored without forwarding (no binding/dest or send failed)');
  return json({ ok: true, status: sent ? 'sent' : 'saved' });
}
