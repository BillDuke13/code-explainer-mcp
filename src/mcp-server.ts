import { McpServer, createMcpHandler, originValidationResponse } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { version } from '../package.json';
import { explainCode } from './analysis/explain';
import { authorize } from './auth';

export const MCP_PATH = '/mcp';

/** Upper bound on analyzed source; keeps worst-case regex work bounded on adversarial input. */
export const MAX_CODE_LENGTH = 100_000;

const MAX_REQUEST_BODY_BYTES = 1_000_000;

function createServer(): McpServer {
	const server = new McpServer({ name: 'code-explainer', version });
	server.registerTool(
		'explain_code',
		{
			title: 'Explain code',
			description:
				'Summarizes a code snippet with static pattern matching: a structure outline, the likely purpose, and its classes and functions. Returns Markdown.',
			inputSchema: z.object({
				code: z.string().max(MAX_CODE_LENGTH).describe('Source code to analyze.'),
				language: z.string().min(1).max(64).describe('Language name, e.g. "typescript", "python", "java", "c#".'),
			}),
			annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
		},
		async ({ code, language }) => ({ content: [{ type: 'text', text: explainCode(code, language) }] }),
	);
	return server;
}

// Stateless serving: the handler builds a fresh McpServer from the factory for every request.
const handler = createMcpHandler(createServer, { maxRequestBodySize: MAX_REQUEST_BODY_BYTES });

export async function serveMcp(request: Request, env: Env): Promise<Response> {
	// The MCP transport spec requires Origin validation to block DNS rebinding from browsers.
	const rejected = originValidationResponse(request, parseHostnames(env.ALLOWED_ORIGINS)) ?? (await authorize(request, env.SHARED_SECRET));
	return rejected ?? handler.fetch(request);
}

function parseHostnames(list: string | undefined): string[] {
	return (list ?? '')
		.split(',')
		.map((hostname) => hostname.trim())
		.filter((hostname) => hostname !== '');
}
