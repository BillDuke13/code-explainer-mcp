import { extractBlock } from './blocks';
import {
	findClasses,
	findImports,
	findTopLevelFunctions,
	MAX_LISTED_DECLARATIONS,
	type ClassDeclaration,
	type FunctionDeclaration,
} from './declarations';
import type { LanguageProfile } from './languages';

const MAX_LISTED_DEPENDENCIES = 3;

/**
 * Renders a plain-text outline of the snippet: imported modules, classes arranged by inheritance,
 * and top-level functions with the other top-level functions they call.
 */
export function renderStructureDiagram(code: string, profile: LanguageProfile): string {
	const classes = findClasses(code, profile);
	const functions = findTopLevelFunctions(code, profile, classes);
	const imports = findImports(code, profile);

	const sections: string[] = [];
	if (imports.length > 0) sections.push(renderDependencies(imports));
	if (classes.length > 0) sections.push(renderClasses(classes));
	if (functions.length > 0) sections.push(renderFunctions(code, functions, profile));
	return sections.length > 0 ? sections.join('\n\n') : '(no declarations found)';
}

function renderDependencies(imports: string[]): string {
	return [
		'Dependencies',
		...imports.slice(0, MAX_LISTED_DEPENDENCIES).map((name) => `  ${name}`),
		...moreLine(imports.length, MAX_LISTED_DEPENDENCIES),
	].join('\n');
}

function renderClasses(allClasses: ClassDeclaration[]): string {
	const classes = allClasses.slice(0, MAX_LISTED_DECLARATIONS);
	// Built from every class so a parent declared past the cap is not mislabeled as external.
	const declared = new Set(allClasses.map((declaration) => declaration.name));
	const childrenOf = new Map<string, ClassDeclaration[]>();
	for (const declaration of classes) {
		if (declaration.parent && declared.has(declaration.parent) && declaration.parent !== declaration.name) {
			childrenOf.set(declaration.parent, [...(childrenOf.get(declaration.parent) ?? []), declaration]);
		}
	}

	const lines = ['Classes'];
	const rendered = new Set<ClassDeclaration>();
	const render = (declaration: ClassDeclaration, depth: number): void => {
		if (rendered.has(declaration)) return;
		rendered.add(declaration);
		const prefix = depth === 0 ? '  ' : `  ${'   '.repeat(depth - 1)}└─ `;
		const external = declaration.parent && !declared.has(declaration.parent) ? ` (extends ${declaration.parent})` : '';
		lines.push(`${prefix}${declaration.name}${external}`);
		for (const child of childrenOf.get(declaration.name) ?? []) render(child, depth + 1);
	};

	for (const declaration of classes) {
		const hasDeclaredParent = declaration.parent !== undefined && childrenOf.get(declaration.parent)?.includes(declaration);
		if (!hasDeclaredParent) render(declaration, 0);
	}
	// Inheritance cycles leave classes without a root; list them rather than drop them.
	for (const declaration of classes) render(declaration, 0);
	return [...lines, ...moreLine(allClasses.length, MAX_LISTED_DECLARATIONS)].join('\n');
}

function renderFunctions(code: string, allFunctions: FunctionDeclaration[], profile: LanguageProfile): string {
	const functions = allFunctions.slice(0, MAX_LISTED_DECLARATIONS);
	const names = new Set(functions.map((fn) => fn.name));
	const lines = ['Functions'];
	for (const fn of functions) {
		// One pass over the body collects every `identifier(`; testing each known name separately
		// would multiply the body scan by the number of functions.
		const body = extractBlock(code, fn.index, profile.blockStyle);
		const called = new Set(Array.from(body.matchAll(/\b(\w+)\s*\(/g), (match) => match[1] ?? ''));
		const callees = [...names].filter((name) => name !== fn.name && called.has(name));
		lines.push(`  ${fn.name}${callees.length > 0 ? ` -> ${callees.join(', ')}` : ''}`);
	}
	return [...lines, ...moreLine(allFunctions.length, MAX_LISTED_DECLARATIONS)].join('\n');
}

function moreLine(total: number, shown: number): string[] {
	return total > shown ? [`  (+${total - shown} more)`] : [];
}
