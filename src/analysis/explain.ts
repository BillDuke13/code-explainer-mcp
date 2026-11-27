import { describeComponent, type ComponentKind } from './component-summary';
import { findClasses, findFunctions, MAX_LISTED_DECLARATIONS } from './declarations';
import { resolveLanguage, type LanguageProfile } from './languages';
import { summarizePurpose } from './purpose';
import { renderStructureDiagram } from './structure-diagram';

/**
 * Builds the Markdown report for a snippet. The analysis is static pattern matching, so the
 * result is a quick orientation aid, not a parse-accurate description.
 */
export function explainCode(code: string, language: string): string {
	const profile = resolveLanguage(language);
	// The label lands in a Markdown heading; collapsing whitespace keeps it on one line.
	const label = language.replace(/\s+/g, ' ').trim() || profile.id;

	return [
		`# ${label} code analysis`,
		'',
		'## Structure',
		'```text',
		renderStructureDiagram(code, profile),
		'```',
		'',
		'## Purpose',
		summarizePurpose(code, profile),
		'',
		'## Classes',
		renderList(code, findClasses(code, profile), 'class', profile),
		'',
		'## Functions',
		renderList(code, findFunctions(code, profile), 'function', profile),
		'',
	].join('\n');
}

function renderList(
	code: string,
	declarations: Array<{ name: string; index: number }>,
	kind: ComponentKind,
	profile: LanguageProfile,
): string {
	if (declarations.length === 0) return 'None detected.';
	const lines = declarations
		.slice(0, MAX_LISTED_DECLARATIONS)
		.map(({ name, index }) => `- \`${name}\`: ${describeComponent(code, index, kind, profile)}`);
	if (declarations.length > MAX_LISTED_DECLARATIONS) {
		lines.push(`- (+${declarations.length - MAX_LISTED_DECLARATIONS} more not shown)`);
	}
	return lines.join('\n');
}
