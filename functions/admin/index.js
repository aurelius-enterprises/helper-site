// Admin dashboard. Cloudflare Access must protect /admin* and /api/admin (see _auth.js).
import { accessOk, forbidden } from './_auth.js';
import { esc } from '../_lib/util.js';

const one = async (env, sql) => (await env.DB.prepare(sql).first()) || {};
const all = async (env, sql) => (await env.DB.prepare(sql).all()).results || [];

export async function onRequestGet({ request, env }) {
  if (!(await accessOk(request, env))) return forbidden();
  const totals = await one(env, 'SELECT COUNT(*) AS total, COUNT(confirmed_at) AS confirmed, SUM(CASE WHEN referred_by IS NOT NULL THEN 1 ELSE 0 END) AS referred, SUM(founding_reserved) AS founding FROM waitlist');
  const weeks = await all(env, "SELECT strftime('%Y-W%W', created_at) AS k, COUNT(*) AS n FROM waitlist GROUP BY k ORDER BY k DESC LIMIT 12");
  const platforms = await all(env, 'SELECT platform AS k, COUNT(*) AS n FROM waitlist GROUP BY platform ORDER BY n DESC');
  const sources = await all(env, "SELECT COALESCE(utm_source, source, '(none)') AS k, COUNT(*) AS n FROM waitlist GROUP BY k ORDER BY n DESC LIMIT 10");
  const wtp = await all(env, "SELECT COALESCE(wtp, '(no answer)') AS k, COUNT(*) AS n FROM waitlist GROUP BY k ORDER BY n DESC");
  const total = totals.total || 0;
  const rate = total ? ((100 * (totals.referred || 0)) / total).toFixed(1) : '0.0';
  const table = (title, rows) =>
    `<h2>${esc(title)}</h2><table>${rows.map((r) => `<tr><td>${esc(r.k)}</td><td>${esc(r.n)}</td></tr>`).join('') || '<tr><td>none</td></tr>'}</table>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Waitlist admin</title>
<style>body{font:15px system-ui;max-width:640px;margin:2rem auto;padding:0 1rem}td{padding:2px 12px 2px 0}</style></head><body>
<h1>Waitlist admin</h1>
<p>Total signups: <b>${esc(total)}</b><br>Confirmed: <b>${esc(totals.confirmed || 0)}</b><br>Referral rate: <b>${esc(rate)}%</b><br>Founding reservations: <b>${esc(totals.founding || 0)}</b></p>
<p><a href="/admin/export.csv">Export CSV</a></p>
${table('Signups per week', weeks)}${table('Platform split', platforms)}${table('Top sources', sources)}${table('Willingness to pay', wtp)}
</body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
