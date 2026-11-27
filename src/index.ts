import { renderInfoPage } from './info-page';
import { MCP_PATH, serveMcp } from './mcp-server';

export default {
	async fetch(request, env): Promise<Response> {
		const { pathname } = new URL(request.url);
		if (pathname === MCP_PATH) return serveMcp(request, env);
		if (pathname !== '/') return new Response('Not Found', { status: 404 });
		if (request.method === 'GET' || request.method === 'HEAD') return renderInfoPage(request);
		return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
	},
} satisfies ExportedHandler<Env>;
