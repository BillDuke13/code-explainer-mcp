# Code Explainer MCP

A remote [Model Context Protocol](https://modelcontextprotocol.io) server on Cloudflare Workers. Its one tool, `explain_code`, returns a Markdown summary of a code snippet: a structure outline, the likely purpose, and the classes and functions it declares.

The analysis is static pattern matching inside the Worker. It makes no LLM calls and no outbound requests, so results are fast and deterministic, but they are heuristics rather than a parse-accurate description.

![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)

## Tool

**`explain_code`** (read-only, idempotent)

| Argument   | Type   | Limits          | Notes                                                                                                        |
| ---------- | ------ | --------------- | ------------------------------------------------------------------------------------------------------------ |
| `code`     | string | ≤ 100,000 chars | Source to analyze.                                                                                           |
| `language` | string | 1–64 chars      | Case-insensitive. Dedicated patterns for JS/TS, Python, Java, and C#; any other value uses generic patterns. |

The result is one text content item:

````markdown
# javascript code analysis

## Structure

```text
Functions
  add
```

## Purpose

No dominant concern detected; likely general-purpose logic.

## Classes

None detected.

## Functions

- `add`: takes parameters and returns a value
````

Doc comments (JSDoc, Python docstrings, `//` comments directly above a declaration) are used as the summary when present. Each list shows at most 100 entries and notes how many were left out.

## Endpoints

| Path   | Method        | Behavior                                                                                         |
| ------ | ------------- | ------------------------------------------------------------------------------------------------ |
| `/mcp` | `POST`        | MCP Streamable HTTP endpoint (stateless). Requires the bearer token.                             |
| `/mcp` | other         | `405` from the MCP handler (after the checks below); stateless serving has no `GET` or `DELETE`. |
| `/`    | `GET`, `HEAD` | HTML info page.                                                                                  |
| `/`    | anything else | `405`.                                                                                           |
| other  | any           | `404`.                                                                                           |

`/mcp` serves the 2026-07-28 protocol revision and falls back to stateless serving for 2025-era clients. Before the MCP handler runs, the Worker returns:

| Status | When                                                                           |
| ------ | ------------------------------------------------------------------------------ |
| `403`  | The request has an `Origin` header whose hostname is not in `ALLOWED_ORIGINS`. |
| `503`  | `SHARED_SECRET` is unset or still the placeholder (the Worker fails closed).   |
| `401`  | The `Authorization: Bearer <SHARED_SECRET>` header is missing or wrong.        |

The MCP handler itself answers `413` for bodies over 1 MB and `415` for a non-JSON `Content-Type`. Oversized `code` and other invalid arguments come back as MCP errors, not HTTP errors.

## Connecting a client

Any client that supports Streamable HTTP with custom headers can connect directly. The exact config keys vary by client; the shape is:

```json
{
	"mcpServers": {
		"code-explainer": {
			"url": "https://<your-worker>.workers.dev/mcp",
			"headers": { "Authorization": "Bearer <SHARED_SECRET>" }
		}
	}
}
```

For clients that only launch local stdio servers, bridge through [`mcp-remote`](https://www.npmjs.com/package/mcp-remote):

```json
{
	"mcpServers": {
		"code-explainer": {
			"command": "npx",
			"args": ["mcp-remote", "https://<your-worker>.workers.dev/mcp", "--header", "Authorization:${AUTH_HEADER}"],
			"env": { "AUTH_HEADER": "Bearer <SHARED_SECRET>" }
		}
	}
}
```

To try the server interactively, run `npx @modelcontextprotocol/inspector`, choose the Streamable HTTP transport, and add the `Authorization` header.

## Configuration

| Variable          | Where                                             | Purpose                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SHARED_SECRET`   | `wrangler secret put` (prod), `.dev.vars` (local) | Bearer token for `/mcp`. The value in `wrangler.jsonc` is a placeholder the Worker rejects.                                                                                                       |
| `ALLOWED_ORIGINS` | `wrangler.jsonc` `vars`                           | Comma-separated hostnames allowed to send an `Origin` header (browser clients). Empty by default, which blocks every browser origin; CLI and desktop clients send no `Origin` and are unaffected. |

## Local development

Requires Node.js 22.12 or later.

```bash
npm install
echo 'SHARED_SECRET=local-dev-secret' > .dev.vars
npm run dev            # http://localhost:8787
npm run smoke          # in another terminal: lists tools and calls explain_code
```

`npm run smoke -- --url https://<your-worker>.workers.dev/mcp` runs the same check against a deployment (export `SHARED_SECRET` first).

| Task                        | Command                                   |
| --------------------------- | ----------------------------------------- |
| All checks (CI runs these)  | `npm run check`                           |
| Tests                       | `npm test`                                |
| Lint / auto-fix             | `npm run lint` / `npm run lint:fix`       |
| Type-check source and tests | `npm run typecheck`                       |
| Format / verify formatting  | `npm run format` / `npm run format:check` |
| Regenerate binding types    | `npm run cf-typegen`                      |

## Deployment

Before deploying:

1. `wrangler secret list` shows `SHARED_SECRET`. If not, run `wrangler secret put SHARED_SECRET`.
2. `wrangler.jsonc` still has the placeholder `YOUR_SECRET_KEY_HERE`. A real value there would be committed and would override the secret store.
3. `git status` is clean, so nothing unreviewed ships.
4. `npm run check` passes.

Then run `npm run deploy`, and `npm run smoke -- --url <deployed-url>/mcp` to confirm.

## Project layout

```text
src/index.ts              Routing (/, /mcp)
src/mcp-server.ts         MCP server, explain_code tool, Origin check
src/auth.ts               Fail-closed bearer-token check
src/info-page.ts          GET / page
src/analysis/             Pure analysis: languages, declarations, blocks, diagram, purpose, summaries
test/                     Vitest suites running in the Workers runtime
scripts/smoke.mjs         End-to-end MCP check
docs/index.html           Architecture notes and known limitations
```

## Security

- `/mcp` requires `Authorization: Bearer <SHARED_SECRET>`, compared as SHA-256 digests with `crypto.subtle.timingSafeEqual`, so response timing leaks neither the secret nor its length.
- The Worker fails closed: until a real secret is configured, every `/mcp` request gets `503`.
- `Origin` validation blocks DNS-rebinding requests from browsers, as the MCP transport spec requires.
- Request bodies are capped at 1 MB and `code` at 100,000 characters. Patterns are anchored and length-bounded, and lists stop at 100 entries, so analysis time grows linearly with input size.
- There is no rate limiting or OAuth. For a shared deployment, add Cloudflare rate limiting rules in front of the Worker.

## License

Apache License 2.0. See [LICENSE](LICENSE).
