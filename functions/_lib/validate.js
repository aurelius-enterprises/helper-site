const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
export const WTP_VALUES = ['no', '5', '10', '15+'];
export const PLATFORMS = ['ios', 'android'];

const truthy = (v) => v === true || ['on', 'true', '1', 'yes'].includes(String(v).toLowerCase());
const clip = (v, n) => (v == null || v === '' ? null : String(v).trim().slice(0, n) || null);

export function validEmail(e) {
  return typeof e === 'string' && e.length <= 254 && EMAIL_RE.test(e);
}

export function validateWaitlist(b) {
  const errors = {};
  const email = String(b.email ?? '').trim().toLowerCase();
  if (!validEmail(email)) errors.email = 'Enter a valid email address.';
  const platform = String(b.platform ?? '').trim().toLowerCase();
  if (!PLATFORMS.includes(platform)) errors.platform = 'Choose iOS or Android.';
  let wtp = null;
  if (b.wtp != null && b.wtp !== '') {
    wtp = String(b.wtp).trim();
    if (!WTP_VALUES.includes(wtp)) errors.wtp = 'Invalid price answer.';
  }
  if (!truthy(b.adult_us)) errors.adult_us = 'Please confirm you are 18+ and in the US.';
  const ref = clip(b.ref ?? b.referred_by, 32);
  return {
    errors,
    value: {
      email, platform, wtp,
      founding: truthy(b.founding) ? 1 : 0,
      source: clip(b.source, 100),
      utm_source: clip(b.utm_source, 100),
      utm_medium: clip(b.utm_medium, 100),
      utm_campaign: clip(b.utm_campaign, 100),
      ref: ref && /^[a-z0-9]+$/i.test(ref) ? ref.toLowerCase() : null,
      turnstile: b['cf-turnstile-response'] ?? b.turnstile_token ?? null,
    },
  };
}

export function validateContact(b) {
  const errors = {};
  const name = String(b.name ?? '').trim();
  const email = String(b.email ?? '').trim().toLowerCase();
  const message = String(b.message ?? '').trim();
  if (!name || name.length > 100) errors.name = 'Enter your name.';
  if (!validEmail(email)) errors.email = 'Enter a valid email address.';
  if (message.length < 3 || message.length > 5000) errors.message = 'Message must be 3 to 5000 characters.';
  return { errors, value: { name, email, message, turnstile: b['cf-turnstile-response'] ?? b.turnstile_token ?? null } };
}
