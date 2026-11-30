// SECURITY: Cloudflare Access MUST protect /admin* and /api/admin* (Zero Trust > Access > Applications).
// Access injects the Cf-Access-Jwt-Assertion header after login. This check is defence in depth only:
// it rejects requests that did not pass through Access, but does not verify the JWT signature.
export function accessOk(request) {
  return !!request.headers.get('cf-access-jwt-assertion');
}
export const forbidden = () => new Response('Forbidden', { status: 403, headers: { 'cache-control': 'no-store' } });
