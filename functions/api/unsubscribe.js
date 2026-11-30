import { actionPage, postedToken, redirect } from '../_lib/util.js';

const valid = (t) => /^[a-f0-9]{16,128}$/.test(t);

// GET only asks; the delete happens on POST (a tap, or a mail client's one-click unsubscribe POST).
export function onRequestGet({ request }) {
  const t = new URL(request.url).searchParams.get('t') || '';
  if (!valid(t)) return redirect('/unsubscribed');
  return actionPage({ title: 'Delete your data', text: 'This removes your email and everything we saved with it from the Helper waitlist.', action: '/api/unsubscribe', token: t, button: 'Delete my data' });
}

// Hard delete: removes the waitlist row entirely.
export async function onRequestPost({ request, env }) {
  const t = await postedToken(request);
  if (valid(t)) await env.DB.prepare('DELETE FROM waitlist WHERE unsub_token = ?').bind(t).run();
  return redirect('/unsubscribed', 303);
}
