# helper-site

The public website for Helper (askhelper.app). Plain HTML/CSS on Cloudflare Pages with Pages Functions and D1.

## Setup (secrets and vars)

Set in Pages (see `.dev.vars.example`): `TURNSTILE_SECRET`, `TURNSTILE_SITE_KEY`, `RESEND_API_KEY`, `FROM_EMAIL`, `SITE_URL`,
`CONTACT_DEST`, `CF_ANALYTICS_TOKEN`, **`IP_SALT`** (required, long random string; signups and contact are refused without it),
**`ACCESS_TEAM_DOMAIN`** and **`ACCESS_AUD`** (required; `/admin` fails closed with 403 without them and verifies the Access JWT).
Put `/admin*` behind Cloudflare Access.

## Before launch checklist

- [ ] Replace `TEAMID` in `public/.well-known/apple-app-site-association` with the Apple team id.
- [ ] Replace `SHA256_PLACEHOLDER` in `public/.well-known/assetlinks.json` with the Play signing key SHA-256.
- [ ] Real Turnstile site key and analytics token; D1 `database_id` in `wrangler.toml`.
- [ ] Legal review of `/privacy` and `/terms` (drafts).

Tests: `npm test` (`node --test test/*.test.js`).
