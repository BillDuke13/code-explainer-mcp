const PLACEHOLDER_SECRET = 'YOUR_SECRET_KEY_HERE';

/**
 * An unset, blank, or placeholder secret counts as not configured, so a deploy that skipped
 * `wrangler secret put` refuses traffic instead of accepting the publicly known default.
 */
export function isSecretConfigured(secret: string | undefined): secret is string {
	return typeof secret === 'string' && secret.trim().length > 0 && secret !== PLACEHOLDER_SECRET;
}

/**
 * Checks the bearer token against `secret`. Returns the rejection response, or `undefined` when
 * the request may proceed.
 */
export async function authorize(request: Request, secret: string | undefined): Promise<Response | undefined> {
	if (!isSecretConfigured(secret)) {
		return new Response('Service not configured: set a real SHARED_SECRET', { status: 503 });
	}
	// The auth scheme name is case-insensitive (RFC 9110 §11.1); the token itself is not.
	const token = /^Bearer\s+(.+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
	if (token === undefined || !(await secretsMatch(token, secret))) {
		return new Response('Unauthorized', { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } });
	}
	return undefined;
}

// Hashing first gives equal-length inputs, so the constant-time comparison leaks neither the
// secret's content nor its length.
async function secretsMatch(a: string, b: string): Promise<boolean> {
	const encoder = new TextEncoder();
	const [digestA, digestB] = await Promise.all([
		crypto.subtle.digest('SHA-256', encoder.encode(a)),
		crypto.subtle.digest('SHA-256', encoder.encode(b)),
	]);
	return crypto.subtle.timingSafeEqual(digestA, digestB);
}
