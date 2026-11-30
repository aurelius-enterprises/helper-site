import { redirect } from '../_lib/util.js';

// Hard delete: removes the waitlist row entirely.
async function handle({ request, env }, status) {
  const t = new URL(request.url).searchParams.get('t') || '';
  if (/^[a-f0-9]{16,128}$/.test(t)) {
    await env.DB.prepare('DELETE FROM waitlist WHERE unsub_token = ?').bind(t).run();
  }
  return redirect('/unsubscribed', status);
}

export const onRequestGet = (c) => handle(c, 302);
export const onRequestPost = (c) => handle(c, 303);
