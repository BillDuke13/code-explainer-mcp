const INFO_PAGE = `<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>Code Explainer MCP</title>
		<style>
			body { font-family: system-ui, sans-serif; max-width: 46rem; margin: 2rem auto; padding: 0 1rem; line-height: 1.5; color: #1f2328; }
			code, pre { font-family: ui-monospace, Menlo, Consolas, monospace; background: #f6f8fa; border-radius: 4px; }
			code { padding: 0.1em 0.3em; }
			pre { padding: 0.75rem 1rem; overflow-x: auto; }
		</style>
	</head>
	<body>
		<h1>Code Explainer MCP</h1>
		<p>
			A remote MCP server. Connect an MCP client to <code>/mcp</code> over Streamable HTTP and send
			<code>Authorization: Bearer &lt;SHARED_SECRET&gt;</code>.
		</p>
		<p>It exposes one tool, <code>explain_code</code>, which takes <code>code</code> and <code>language</code> and returns a Markdown summary.</p>
		<pre>{
  "mcpServers": {
    "code-explainer": {
      "url": "https://&lt;your-worker&gt;.workers.dev/mcp",
      "headers": { "Authorization": "Bearer &lt;SHARED_SECRET&gt;" }
    }
  }
}</pre>
	</body>
</html>
`;

export function renderInfoPage(request: Request): Response {
	return new Response(request.method === 'HEAD' ? null : INFO_PAGE, {
		headers: { 'Content-Type': 'text/html; charset=utf-8' },
	});
}
