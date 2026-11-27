import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		cloudflareTest({
			wrangler: { configPath: './wrangler.jsonc' },
			// The committed SHARED_SECRET is a placeholder that the fail-closed guard rejects,
			// so tests need a real value to reach the MCP handler.
			miniflare: {
				bindings: {
					SHARED_SECRET: 'test-shared-secret',
					ALLOWED_ORIGINS: 'trusted.example',
				},
			},
		}),
	],
});
