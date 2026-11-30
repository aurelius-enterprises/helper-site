// Sends mail through Resend. Without RESEND_API_KEY it logs and returns {pending:true}.
// env.__fetch can inject a fetch for tests.
export async function sendMail(env, { to, subject, text, html }) {
  if (!env.RESEND_API_KEY) {
    console.log(`[mail] RESEND_API_KEY missing; not sending "${subject}" to ${String(to).replace(/^(.).*(@.*)$/, '$1***$2')}`);
    return { pending: true };
  }
  try {
    const r = await (env.__fetch || fetch)('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.FROM_EMAIL || 'Helper <onboarding@resend.dev>', to: [to], subject, text, html }),
    });
    if (!r.ok) {
      console.log(`[mail] Resend returned ${r.status}`);
      return { pending: true, error: r.status };
    }
    return { sent: true };
  } catch (e) {
    console.log(`[mail] send failed: ${e && e.message}`);
    return { pending: true, error: 'network' };
  }
}
