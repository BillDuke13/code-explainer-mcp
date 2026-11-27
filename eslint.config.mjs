import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
	{
		ignores: ['worker-configuration.d.ts', '.wrangler/**', 'node_modules/**', 'dist/**', '.gitnexus/**'],
	},
	js.configs.recommended,
	tseslint.configs.recommended,
	{
		files: ['scripts/**/*.mjs'],
		languageOptions: { globals: globals.node },
	},
	// Prettier owns formatting; this turns off every ESLint rule that would fight it.
	prettier,
);
