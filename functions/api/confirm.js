import { redirect } from '../_lib/util.js';

export async function onRequestGet({ request, env }) {
  const t = new URL(request.url).searchParams.get('t') || '';
  if (!/^[a-f0-9]{16,128}$/.test(t)) return redirect('/confirmed?invalid=1');
  const row = await env.DB.prepare('SELECT id, referral_code, confirmed_at FROM waitlist WHERE confirm_token = ?').bind(t).first();
  if (!row) return redirect('/confirmed?invalid=1');
  if (!row.confirmed_at) {
    await env.DB.prepare('UPDATE waitlist SET confirmed_at = ? WHERE id = ?').bind(new Date().toISOString(), row.id).run();
  }
  return redirect(`/confirmed?code=${encodeURIComponent(row.referral_code)}`);
}
