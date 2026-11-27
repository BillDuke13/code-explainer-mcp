import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { env, SELF } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAX_CODE_LENGTH } from '../src/mcp-server';

let client: Client;

beforeEach(async () => {
	client = new Client({ name: 'test-client', version: '1.0.0' });
	const transport = new StreamableHTTPClientTransport(new URL('https://example.com/mcp'), {
		fetch: (input, init) => SELF.fetch(input, init),
		requestInit: { headers: { Authorization: `Bearer ${env.SHARED_SECRET}` } },
	});
	await client.connect(transport);
});

afterEach(async () => {
	await client.close();
});

function textOf(result: Awaited<ReturnType<Client['callTool']>>): string {
	const [first] = result.content as Array<{ type: string; text?: string }>;
	return first?.type === 'text' ? (first.text ?? '') : '';
}

describe('MCP server', () => {
	it('identifies itself', () => {
		expect(client.getServerVersion()?.name).toBe('code-explainer');
	});

	it('lists explain_code as a read-only tool', async () => {
		const { tools } = await client.listTools();
		expect(tools.map((tool) => tool.name)).toEqual(['explain_code']);
		expect(tools[0]?.annotations?.readOnlyHint).toBe(true);
		expect(tools[0]?.inputSchema.required).toEqual(['code', 'language']);
	});

	it('returns the Markdown report', async () => {
		const result = await client.callTool({
			name: 'explain_code',
			arguments: { code: 'const multiply = (a, b) => a * b;', language: 'ts' },
		});
		expect(result.isError).toBeFalsy();
		const report = textOf(result);
		expect(report.startsWith('# ts code analysis')).toBe(true);
		expect(report).toContain('- `multiply`:');
	});

	it('rejects code over the size limit as invalid input', async () => {
		const result = await client.callTool({
			name: 'explain_code',
			arguments: { code: 'a'.repeat(MAX_CODE_LENGTH + 1), language: 'javascript' },
		});
		expect(result.isError).toBe(true);
		expect(textOf(result)).toMatch(/^Input validation error: .*code: Too big/);
	});
});
