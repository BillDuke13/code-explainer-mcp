# AGENTS.md

Repository rules for anyone (human or tool) changing this code. Setup, API, and deployment details live in [README.md](README.md); architecture lives in [docs/index.html](docs/index.html).

## Commands

- `npm run check` runs lint, typecheck, format check, and tests; it must pass before a change is done.
- `npm run cf-typegen` after editing bindings or vars in `wrangler.jsonc` (rewrites `worker-configuration.d.ts`; never edit that file by hand).
- `npm run smoke` against a running `npm run dev` for an end-to-end MCP call.

## Boundaries

- `src/analysis/` is pure: string in, string out. It must not import from `src/` outside the folder, from the MCP SDK, or touch `Request`/`Env`.
- `src/mcp-server.ts` owns the MCP contract (tool name `explain_code`, input schema, limits). Changing it is a breaking change for clients; update README and tests in the same change.
- `src/auth.ts` must keep failing closed: an unset or placeholder `SHARED_SECRET` returns `503`, never a pass.
- New language support goes in `src/analysis/languages.ts` (patterns) and `src/analysis/purpose.ts` (signals), with tests in `test/analysis/`.

## Conventions

- Prettier owns formatting (tabs, single quotes, semicolons, width 140); keep formatting rules out of ESLint.
- Comments explain why, not what. No narration comments.
- Report wording is plain and factual; avoid hedging filler and conversational phrasing.

## Secrets

`wrangler.jsonc` ships `SHARED_SECRET` as the placeholder `YOUR_SECRET_KEY_HERE`. Never commit a real value. Use `wrangler secret put SHARED_SECRET` in production and `.dev.vars` (gitignored) locally.

## Workflow

Solo project: commit directly to `main`; no PR flow.
