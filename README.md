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

## Refreshing processors.json

`data/processors.json` is the customer-facing processor list behind the table in `public/privacy/index.html`. It is derived
(and re-worded in plain words) from `catalog/third_parties.yaml` in `aurelius-enterprises/personal-agent` (source of truth,
with `docs/DATA_FLOWS.md`). To refresh: read the yaml, update `data/processors.json` (skip internal-only entries: see its
`skipped` list), then update the `<tr data-id=...>` rows in the privacy page to match word for word. `npm test` fails if they differ.

## Lawyer checklist

- [ ] The processor list (`data/processors.json` / privacy table): complete, correctly described, correct role (processor vs. service provider).
- [ ] Retention lines: Anthropic "up to 30 days" and every "We're confirming this." entry once confirmed.
- [ ] "Never used to train AI": true on the API key we use for guests; confirm wording and any consumer-subscription use.
- [ ] "Never sold" and "no ads" wording, against the affiliate-links section.
- [ ] Any comparative or marketing wording on `/privacy/how-we-treat-your-information/` (none names a competitor; confirm).
- [ ] Backups "within 14 days" and the deletion route.
