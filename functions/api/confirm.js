import { actionPage, postedToken, redirect } from '../_lib/util.js';

const valid = (t) => /^[a-f0-9]{16,128}$/.test(t);

// GET only shows a page that posts itself; scanners that prefetch links cannot confirm a signup.
export function onRequestGet({ request }) {
  const t = new URL(request.url).searchParams.get('t') || '';
  if (!valid(t)) return redirect('/confirmed?invalid=1');
  return actionPage({ title: 'Confirm your email', text: 'One moment while we confirm your spot.', action: '/api/confirm', token: t, button: 'Confirm my email', autoSubmit: true });
}

export async function onRequestPost({ request, env }) {
  const t = await postedToken(request);
  if (!valid(t)) return redirect('/confirmed?invalid=1', 303);
  const row = await env.DB.prepare('SELECT id, referral_code, confirmed_at FROM waitlist WHERE confirm_token = ?').bind(t).first();
  if (!row) return redirect('/confirmed?invalid=1', 303);
  if (!row.confirmed_at) {
    await env.DB.prepare('UPDATE waitlist SET confirmed_at = ? WHERE id = ?').bind(new Date().toISOString(), row.id).run();
  }
  return redirect(`/confirmed?code=${encodeURIComponent(row.referral_code)}`, 303);
}
