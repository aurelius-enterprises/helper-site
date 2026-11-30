import { json, readBody, ipHash, clientIp, token, referralCode, siteUrl, esc } from '../_lib/util.js';
import { validateWaitlist } from '../_lib/validate.js';
import { verifyTurnstile } from '../_lib/turnstile.js';
import { rateLimit } from '../_lib/ratelimit.js';
import { sendMail } from '../_lib/mail.js';

async function placeFor(env, id) {
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM waitlist WHERE confirmed_at IS NOT NULL AND id < ?').bind(id).first();
  return (r?.n ?? 0) + 1;
}

async function sendConfirmation(env, request, row) {
  const base = siteUrl(env, request);
  const confirm = `${base}/api/confirm?t=${row.confirm_token}`;
  const unsub = `${base}/api/unsubscribe?t=${row.unsub_token}`;
  const text = `Confirm your spot on the Helper waitlist:\n${confirm}\n\nIf you did not sign up, ignore this email.\nDelete your data any time: ${unsub}\n`;
  const html = `<p>Confirm your spot on the Helper waitlist:</p><p><a href="${esc(confirm)}">Confirm my email</a></p><p>If you did not sign up, ignore this email.</p><p><a href="${esc(unsub)}">Delete my data</a></p>`;
  return sendMail(env, { to: row.email, subject: 'Confirm your Helper waitlist spot', text, html });
}

export async function onRequestPost({ request, env }) {
  const body = await readBody(request);
  if (!body) return json({ ok: false, error: 'bad_request' }, 400);
  const { errors, value: v } = validateWaitlist(body);
  if (Object.keys(errors).length) return json({ ok: false, error: 'validation', fields: errors }, 400);

  const hash = await ipHash(request, env);
  if (!(await rateLimit(env, `waitlist:${hash}`, 5, 600))) return json({ ok: false, error: 'rate_limited' }, 429);
  if (!(await verifyTurnstile(env, v.turnstile, clientIp(request)))) return json({ ok: false, error: 'turnstile' }, 403);

  const base = siteUrl(env, request);
  let row = await env.DB.prepare('SELECT * FROM waitlist WHERE email = ?').bind(v.email).first();
  let mail = null;
  if (row) {
    if (!row.confirmed_at) mail = await sendConfirmation(env, request, row);
  } else {
    let referredBy = null;
    if (v.ref) {
      const r = await env.DB.prepare('SELECT referral_code FROM waitlist WHERE referral_code = ?').bind(v.ref).first();
      if (r) referredBy = r.referral_code;
    }
    const fresh = {
      email: v.email, confirm_token: token(), unsub_token: token(), code: referralCode(),
    };
    try {
      await env.DB.prepare(
        'INSERT INTO waitlist (email, platform, source, utm_source, utm_medium, utm_campaign, referral_code, referred_by, wtp, founding_reserved, confirm_token, unsub_token, created_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(v.email, v.platform, v.source, v.utm_source, v.utm_medium, v.utm_campaign, fresh.code, referredBy, v.wtp, v.founding, fresh.confirm_token, fresh.unsub_token, new Date().toISOString(), hash).run();
    } catch (e) {
      // concurrent duplicate signup: fall through and treat as existing
      if (!/unique/i.test(String(e && e.message))) throw e;
    }
    row = await env.DB.prepare('SELECT * FROM waitlist WHERE email = ?').bind(v.email).first();
    mail = await sendConfirmation(env, request, row);
  }

  const status = mail && mail.pending ? 'saved_confirmation_pending' : 'confirmation_sent';
  return json({ ok: true, status, place: await placeFor(env, row.id), referralUrl: `${base}/?ref=${row.referral_code}` });
}
