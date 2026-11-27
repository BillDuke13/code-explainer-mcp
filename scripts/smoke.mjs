// Calls explain_code on a running server through the official MCP client.
// Usage: npm run smoke [-- --url https://<worker>.workers.dev/mcp]
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { url: { type: 'string', default: 'http://localhost:8787/mcp' } } });

const secret = process.env.SHARED_SECRET;
if (!secret || secret === 'YOUR_SECRET_KEY_HERE') {
	console.error('FAIL: set a real SHARED_SECRET in .dev.vars or the environment.');
	process.exit(1);
}

const client = new Client({ name: 'smoke', version: '1.0.0' });
const transport = new StreamableHTTPClientTransport(new URL(values.url), {
	requestInit: { headers: { Authorization: `Bearer ${secret}` } },
});

try {
	await client.connect(transport);
	const { tools } = await client.listTools();
	if (!tools.some((tool) => tool.name === 'explain_code')) throw new Error('explain_code is not listed');

	const result = await client.callTool({
		name: 'explain_code',
		arguments: { code: 'function add(a, b) { return a + b; }', language: 'javascript' },
	});
	const text = result.content?.[0]?.type === 'text' ? result.content[0].text : '';
	if (result.isError || !text) throw new Error(`tool call failed: ${JSON.stringify(result.content)}`);

	console.log(`PASS: ${values.url}`);
	console.log(text.split('\n').slice(0, 8).join('\n'));
} catch (error) {
	console.error(`FAIL: ${values.url}: ${error instanceof Error ? error.message : String(error)}`);
	process.exitCode = 1;
} finally {
	await client.close();
}
