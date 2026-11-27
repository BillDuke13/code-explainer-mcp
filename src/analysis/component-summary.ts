import { extractBlock } from './blocks';
import type { LanguageProfile } from './languages';

export type ComponentKind = 'class' | 'function';

type Concern = 'ui' | 'data' | 'network' | 'utility' | 'event' | 'auth' | 'file' | 'math';

const CONCERN_SIGNALS: Record<Concern, readonly RegExp[]> = {
	ui: [/render/i, /component/i, /view/i, /display/i, /dom/i, /element/i, /ui/i],
	data: [/data/i, /state/i, /store/i, /model/i, /entity/i, /repository/i],
	network: [/fetch/i, /http/i, /request/i, /api/i, /url/i, /endpoint/i],
	utility: [/util/i, /helper/i, /format/i, /convert/i, /transform/i],
	event: [/event/i, /listener/i, /handler/i, /callback/i, /click/i, /change/i],
	auth: [/auth/i, /login/i, /permission/i, /role/i, /access/i, /token/i],
	file: [/file/i, /read/i, /write/i, /save/i, /load/i, /path/i],
	math: [/calc/i, /compute/i, /sum/i, /average/i, /math/i, /formula/i],
};

const CLASS_SUMMARIES: Partial<Record<Concern, string>> = {
	ui: 'UI component (rendering, user interaction)',
	data: 'holds data or state',
	network: 'wraps network or API calls',
	auth: 'handles authentication or authorization',
	file: 'handles file I/O',
};

/**
 * Summarizes one class or function. A doc comment wins when present; otherwise the summary is
 * inferred from keyword signals in the declaration's body.
 */
export function describeComponent(code: string, index: number, kind: ComponentKind, profile: LanguageProfile): string {
	const block = extractBlock(code, index, profile.blockStyle);
	const documented = leadingComment(code, index, profile) ?? innerDocComment(block);
	if (documented) return documented;

	const concern = dominantConcern(block);
	return kind === 'class' ? describeClass(block, concern) : describeFunction(block, concern);
}

function describeClass(block: string, concern: Concern | undefined): string {
	const summary = concern && CLASS_SUMMARIES[concern];
	if (summary) return summary;
	const header = block.split('\n', 1)[0] ?? '';
	return /\bextends\b|\bimplements\b|\(\s*\w/.test(header) ? 'extends another type' : 'groups related data and behavior';
}

function describeFunction(block: string, concern: Concern | undefined): string {
	const returnsValue = /\breturn\b|=>\s*[^{\s]/.test(block);
	const takesParameters = /^[^(]*\(\s*[^)\s]/.test(block);
	switch (concern) {
		case 'ui':
			return returnsValue ? 'builds UI elements' : 'renders UI elements';
		case 'data':
			return returnsValue ? 'transforms data and returns the result' : 'updates data or state';
		case 'network':
			return 'makes network or API calls';
		case 'utility':
			return returnsValue ? 'helper that returns a computed value' : 'helper with side effects';
		case 'event':
			return 'event handler';
		case 'auth':
			return 'handles authentication or authorization';
		case 'file':
			return 'reads or writes files';
		case 'math':
			return 'performs calculations';
		default:
			if (returnsValue && takesParameters) return 'takes parameters and returns a value';
			if (returnsValue) return 'returns a value';
			if (takesParameters) return 'takes parameters; no return value';
			return 'no dominant pattern detected';
	}
}

function dominantConcern(block: string): Concern | undefined {
	let best: { concern: Concern; score: number } | undefined;
	for (const concern of Object.keys(CONCERN_SIGNALS) as Concern[]) {
		const score = CONCERN_SIGNALS[concern].filter((signal) => signal.test(block)).length;
		if (score > 0 && (!best || score > best.score)) best = { concern, score };
	}
	return best?.concern;
}

// Doc comments are short; looking further back only costs time on large inputs.
const LEADING_COMMENT_WINDOW = 4_000;

/** A `/** … *\/` block, or a run of line comments, directly above the declaration. */
function leadingComment(code: string, index: number, profile: LanguageProfile): string | undefined {
	const lineStart = code.lastIndexOf('\n', index) + 1;
	const above = code.slice(Math.max(0, lineStart - LEADING_COMMENT_WINDOW), lineStart).trimEnd();
	if (above.endsWith('*/')) {
		const start = above.lastIndexOf('/*');
		return above.startsWith('/**', start) ? cleanDocBlock(above.slice(start + 3, -2)) : undefined;
	}

	// `#` starts a comment only in Python; elsewhere it is likely a preprocessor directive.
	const linePattern = profile.id === 'python' ? /^\s*#\s?(.*)$/ : /^\s*\/\/\s?(.*)$/;
	const lines: string[] = [];
	for (const line of above.split('\n').reverse()) {
		const match = linePattern.exec(line);
		if (!match || match[1]?.startsWith('!')) break;
		lines.unshift(match[1] ?? '');
	}
	return nonEmpty(lines.join(' '));
}

/** A Python docstring, JSDoc block, or the first run of `//` lines inside the declaration. */
function innerDocComment(block: string): string | undefined {
	const docstring = /(?:'''|""")([\s\S]*?)(?:'''|""")/.exec(block)?.[1];
	if (docstring !== undefined) return nonEmpty(docstring.replace(/\s+/g, ' '));

	const jsdoc = /\/\*\*([\s\S]*?)\*\//.exec(block)?.[1];
	if (jsdoc !== undefined) return cleanDocBlock(jsdoc);

	const lines: string[] = [];
	for (const line of block.split('\n')) {
		const trimmed = line.trim();
		if (trimmed.startsWith('//')) lines.push(trimmed.slice(2).trim());
		else if (lines.length > 0 && trimmed !== '') break;
	}
	return nonEmpty(lines.join(' '));
}

/** Drops leading asterisks and everything from the first `@tag` line on. */
function cleanDocBlock(body: string): string | undefined {
	const lines = body.split('\n').map((line) => line.replace(/^\s*\*?\s?/, '').trim());
	const tagLine = lines.findIndex((line) => line.startsWith('@'));
	return nonEmpty((tagLine === -1 ? lines : lines.slice(0, tagLine)).join(' '));
}

function nonEmpty(text: string): string | undefined {
	const normalized = text.replace(/\s+/g, ' ').trim();
	return normalized === '' ? undefined : normalized;
}
