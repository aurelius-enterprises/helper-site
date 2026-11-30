// CSV export. Cloudflare Access must protect /admin* (see _auth.js). No tokens or IP hashes are exported.
import { accessOk, forbidden } from './_auth.js';

const cell = (v) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // spreadsheet formula injection guard
  return `"${s.replace(/"/g, '""')}"`;
};

export async function onRequestGet({ request, env }) {
  if (!(await accessOk(request, env))) return forbidden();
  const rows = (await env.DB.prepare('SELECT email, platform, source, utm_source, utm_medium, utm_campaign, referral_code, referred_by, wtp, founding_reserved, confirmed_at, created_at FROM waitlist ORDER BY id').all()).results || [];
  const cols = ['email', 'platform', 'status', 'source', 'utm_source', 'utm_medium', 'utm_campaign', 'referral_code', 'referred_by', 'wtp', 'founding_reserved', 'created_at'];
  const lines = [cols.join(',')];
  for (const r of rows) {
    lines.push(cols.map((c) => cell(c === 'status' ? (r.confirmed_at ? 'confirmed' : 'unconfirmed') : r[c])).join(','));
  }
  return new Response(lines.join('\n') + '\n', {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="waitlist.csv"', 'cache-control': 'no-store' },
  });
}
