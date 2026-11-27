import { describe, expect, it } from 'vitest';
import { authorize, isSecretConfigured } from '../src/auth';

function requestWith(authorization?: string): Request {
	return new Request('https://example.com/mcp', {
		method: 'POST',
		headers: authorization === undefined ? {} : { Authorization: authorization },
	});
}

describe('isSecretConfigured', () => {
	it('rejects unset, empty, blank, and placeholder secrets', () => {
		expect(isSecretConfigured(undefined)).toBe(false);
		expect(isSecretConfigured('')).toBe(false);
		expect(isSecretConfigured('   ')).toBe(false);
		expect(isSecretConfigured('YOUR_SECRET_KEY_HERE')).toBe(false);
	});

	it('accepts a real secret', () => {
		expect(isSecretConfigured('a-real-secret')).toBe(true);
	});
});

describe('authorize', () => {
	it('fails closed with 503 when the secret is the placeholder', async () => {
		const response = await authorize(requestWith('Bearer YOUR_SECRET_KEY_HERE'), 'YOUR_SECRET_KEY_HERE');
		expect(response?.status).toBe(503);
	});

	it('rejects a missing or wrong token with 401 and a Bearer challenge', async () => {
		for (const header of [undefined, 'Bearer wrong', 'secret', 'Basic secret', 'Bearer SECRET']) {
			const response = await authorize(requestWith(header), 'secret');
			expect(response?.status).toBe(401);
			expect(response?.headers.get('WWW-Authenticate')).toBe('Bearer');
		}
	});

	it('lets a matching token through, with the scheme in any case', async () => {
		expect(await authorize(requestWith('Bearer secret'), 'secret')).toBeUndefined();
		expect(await authorize(requestWith('bearer secret'), 'secret')).toBeUndefined();
	});
});
