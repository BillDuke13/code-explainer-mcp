import { env, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

const BASE = 'https://example.com';

// A minimal MCP request; routing and auth are decided before the body is read.
function postMcp(headers: Record<string, string>): Promise<Response> {
	return SELF.fetch(`${BASE}/mcp`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
	});
}

describe('info page', () => {
	it('serves HTML on GET', async () => {
		const response = await SELF.fetch(`${BASE}/`);
		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toContain('text/html');
		expect(await response.text()).toContain('/mcp');
	});

	it('serves headers without a body on HEAD', async () => {
		const response = await SELF.fetch(`${BASE}/`, { method: 'HEAD' });
		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toContain('text/html');
		expect(await response.text()).toBe('');
	});

	it('rejects POST on the root path', async () => {
		const response = await SELF.fetch(`${BASE}/`, { method: 'POST', body: '{}' });
		expect(response.status).toBe(405);
		expect(response.headers.get('Allow')).toBe('GET, HEAD');
	});
});

describe('routing', () => {
	it('returns 404 for unknown paths', async () => {
		expect((await SELF.fetch(`${BASE}/nope`)).status).toBe(404);
	});
});

describe('/mcp access control', () => {
	it('requires a bearer token', async () => {
		const response = await postMcp({});
		expect(response.status).toBe(401);
		expect(response.headers.get('WWW-Authenticate')).toBe('Bearer');
	});

	it('rejects a wrong token', async () => {
		expect((await postMcp({ Authorization: 'Bearer wrong' })).status).toBe(401);
	});

	it('rejects an Origin outside ALLOWED_ORIGINS before checking auth', async () => {
		const response = await postMcp({ Origin: 'https://evil.example', Authorization: `Bearer ${env.SHARED_SECRET}` });
		expect(response.status).toBe(403);
	});

	it('accepts an allowed Origin', async () => {
		const response = await postMcp({ Origin: 'https://trusted.example', Authorization: `Bearer ${env.SHARED_SECRET}` });
		expect(response.status).toBe(200);
	});

	it('accepts requests without an Origin header', async () => {
		expect((await postMcp({ Authorization: `Bearer ${env.SHARED_SECRET}` })).status).toBe(200);
	});

	it('answers authorized GET with 405 because serving is stateless', async () => {
		const response = await SELF.fetch(`${BASE}/mcp`, {
			headers: { Accept: 'text/event-stream', Authorization: `Bearer ${env.SHARED_SECRET}` },
		});
		expect(response.status).toBe(405);
	});

	it('rejects a non-JSON Content-Type with 415', async () => {
		expect((await postMcp({ Authorization: `Bearer ${env.SHARED_SECRET}`, 'Content-Type': 'text/plain' })).status).toBe(415);
	});

	it('rejects bodies over 1 MB with 413', async () => {
		const response = await SELF.fetch(`${BASE}/mcp`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Accept: 'application/json, text/event-stream',
				Authorization: `Bearer ${env.SHARED_SECRET}`,
			},
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { padding: 'x'.repeat(1_000_001) } }),
		});
		expect(response.status).toBe(413);
	});
});
