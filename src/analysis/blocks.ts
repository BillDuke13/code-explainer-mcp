import type { BlockStyle } from './languages';

/**
 * Longest block returned. Summaries only need the start of a body, and the cap keeps per-
 * declaration work bounded when braces never close.
 */
export const MAX_BLOCK_LENGTH = 10_000;

/**
 * Returns the source of the declaration that starts at `start`: through the matching closing
 * brace for brace-delimited languages, or through the indented body for Python. Truncated to
 * MAX_BLOCK_LENGTH characters.
 */
export function extractBlock(code: string, start: number, style: BlockStyle): string {
	return style === 'indent' ? extractIndentedBlock(code, start) : extractBracedBlock(code, start);
}

function extractBracedBlock(code: string, start: number): string {
	const limit = Math.min(code.length, start + MAX_BLOCK_LENGTH);
	const open = code.indexOf('{', start);
	const semicolon = code.indexOf(';', start);

	// A statement that ends before any brace (an expression-bodied arrow function, an abstract
	// method) has no body of its own; scanning on would swallow the next declaration.
	if (open === -1 || open >= limit || (semicolon !== -1 && semicolon < open)) {
		const end = semicolon !== -1 && semicolon < limit ? semicolon + 1 : Math.min(lineEnd(code, start), limit);
		return code.slice(start, end);
	}

	// Braces inside strings and comments are counted too; good enough for a heuristic summary.
	let depth = 1;
	let cursor = open + 1;
	while (depth > 0 && cursor < limit) {
		if (code[cursor] === '{') depth++;
		else if (code[cursor] === '}') depth--;
		cursor++;
	}
	return code.slice(start, cursor);
}

/**
 * The block runs until the first later non-blank line that is indented no deeper than the header
 * line. Blank lines inside the body stay part of the block.
 */
function extractIndentedBlock(code: string, start: number): string {
	const limit = Math.min(code.length, start + MAX_BLOCK_LENGTH);
	const headerIndent = indentationOf(code.slice(code.lastIndexOf('\n', start) + 1));
	const headerEnd = code.indexOf('\n', start);
	if (headerEnd === -1 || headerEnd >= limit) return code.slice(start, limit);

	let cursor = headerEnd + 1;
	let blockEnd = cursor;
	while (cursor < limit) {
		const end = lineEnd(code, cursor);
		const line = code.slice(cursor, end);
		if (line.trim() !== '' && indentationOf(line) <= headerIndent) break;
		cursor = end + 1;
		blockEnd = Math.min(cursor, limit);
	}
	return code.slice(start, blockEnd);
}

function indentationOf(line: string): number {
	return line.length - line.replace(/^[ \t]+/, '').length;
}

function lineEnd(code: string, from: number): number {
	const end = code.indexOf('\n', from);
	return end === -1 ? code.length : end;
}
