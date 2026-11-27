import { extractBlock } from './blocks';
import { firstCapture, type LanguageProfile } from './languages';

export interface ClassDeclaration {
	name: string;
	/** Parent type as written in the source; may name a type that is not declared in the snippet. */
	parent: string | undefined;
	index: number;
}

export interface FunctionDeclaration {
	name: string;
	index: number;
}

/** Per-kind cap on declarations that get a block extracted and summarized, bounding work per request. */
export const MAX_LISTED_DECLARATIONS = 100;

// The JVM and generic patterns match `keyword (...) {`, so control-flow keywords must be filtered out.
const NOT_FUNCTION_NAMES = new Set([
	'if',
	'for',
	'foreach',
	'while',
	'switch',
	'catch',
	'return',
	'else',
	'do',
	'try',
	'with',
	'using',
	'lock',
	'synchronized',
	'new',
]);

export function findClasses(code: string, profile: LanguageProfile): ClassDeclaration[] {
	return Array.from(code.matchAll(profile.classPattern), (match) => ({
		name: match[1] ?? '',
		parent: match[2]?.trim() || undefined,
		index: match.index,
	})).filter((declaration) => declaration.name !== '');
}

/** All named functions and methods, including JavaScript-style arrow functions, in source order. */
export function findFunctions(code: string, profile: LanguageProfile): FunctionDeclaration[] {
	const patterns = profile.arrowFunctionPattern ? [profile.functionPattern, profile.arrowFunctionPattern] : [profile.functionPattern];
	const found: FunctionDeclaration[] = [];
	for (const pattern of patterns) {
		for (const match of code.matchAll(pattern)) {
			const name = firstCapture(match);
			if (name !== undefined && !NOT_FUNCTION_NAMES.has(name)) {
				found.push({ name, index: match.index });
			}
		}
	}
	return found.sort((a, b) => a.index - b.index);
}

/** Functions that are not nested inside one of the given classes. */
export function findTopLevelFunctions(code: string, profile: LanguageProfile, classes: ClassDeclaration[]): FunctionDeclaration[] {
	// Classes nested inside an earlier class span add nothing, and skipping them keeps the total
	// scan linear even when braces never close.
	const classSpans: Array<{ start: number; end: number }> = [];
	for (const declaration of classes) {
		const previous = classSpans.at(-1);
		if (previous && declaration.index < previous.end) continue;
		classSpans.push({
			start: declaration.index,
			end: declaration.index + extractBlock(code, declaration.index, profile.blockStyle).length,
		});
	}
	return findFunctions(code, profile).filter((fn) => !classSpans.some((span) => fn.index > span.start && fn.index < span.end));
}

/** Imported module names, de-duplicated, in source order. */
export function findImports(code: string, profile: LanguageProfile): string[] {
	const names = Array.from(code.matchAll(profile.importPattern), (match) => firstCapture(match)?.trim() ?? 'external dependency');
	return [...new Set(names)];
}
