export type LanguageId = 'javascript' | 'python' | 'java' | 'csharp' | 'generic';

export type BlockStyle = 'braces' | 'indent';

/** The patterns the analyzers use to find declarations in one language family. */
export interface LanguageProfile {
	readonly id: LanguageId;
	readonly blockStyle: BlockStyle;
	/** Group 1 is the class name; group 2, when present, is the parent type. */
	readonly classPattern: RegExp;
	/** The function name is the first capture group that participated in the match. */
	readonly functionPattern: RegExp;
	readonly arrowFunctionPattern?: RegExp;
	/** The module name is the first participating capture group; patterns without groups match bare keywords. */
	readonly importPattern: RegExp;
}

// Two rules keep matching linear on adversarial input: patterns that can start mid-text anchor on
// `\b` so a run of spaces or one long word offers a single start, and every scan-ahead class like
// `[^)]` is bounded to {0,256} instead of rescanning to the end of input from each start.
const ARROW_FUNCTION = /const\s+(\w+)\s*=\s*(?:async\s+)?(?:\([^)]{0,256}\)|[^=\n]{0,256})\s*=>/g;

const JVM_STYLE = {
	blockStyle: 'braces',
	classPattern: /class\s+(\w+)(?:\s+extends\s+(\w+))?(?:\s+implements\s+([^{]{1,256}))?/g,
	functionPattern: /(?:\b(?:public|private|protected|static)\s+)?\b\w+\s+(\w+)\s*\([^)]{0,256}\)\s*\{/g,
	importPattern: /import\s+([^;\n]{1,256});/g,
} as const;

const PROFILES: Record<LanguageId, LanguageProfile> = {
	javascript: {
		id: 'javascript',
		blockStyle: 'braces',
		classPattern: /class\s+(\w+)(?:\s+extends\s+(\w+))?/g,
		functionPattern: /function\s+(\w+)/g,
		arrowFunctionPattern: ARROW_FUNCTION,
		importPattern: /import\s+(?:[^'"\n]{0,256}?\bfrom\b\s*)?['"]([^'"\n]{1,256})['"]/g,
	},
	python: {
		id: 'python',
		blockStyle: 'indent',
		classPattern: /class\s+(\w+)\s*(?:\(([^)]{0,256})\))?\s*:/g,
		functionPattern: /def\s+(\w+)/g,
		importPattern: /(?:from\s+(\w+(?:\.\w+)*)\s+import|import\s+(\w+(?:\.\w+)*))/g,
	},
	java: { id: 'java', ...JVM_STYLE },
	csharp: { id: 'csharp', ...JVM_STYLE },
	generic: {
		id: 'generic',
		blockStyle: 'braces',
		classPattern: /class\s+(\w+)/g,
		functionPattern: /function\s+(\w+)|def\s+(\w+)|\b(\w+)\s*\([^)]{0,256}\)\s*\{/g,
		arrowFunctionPattern: ARROW_FUNCTION,
		importPattern: /\b(?:import|require|include|using)\b\s*\(?\s*['"<]?([\w./@-]+)/g,
	},
};

const ALIASES: Record<string, LanguageId> = {
	javascript: 'javascript',
	js: 'javascript',
	jsx: 'javascript',
	typescript: 'javascript',
	ts: 'javascript',
	tsx: 'javascript',
	python: 'python',
	py: 'python',
	java: 'java',
	'c#': 'csharp',
	csharp: 'csharp',
	cs: 'csharp',
};

/** Maps a user-supplied language name (case-insensitive) to its profile; unknown names get the generic profile. */
export function resolveLanguage(name: string): LanguageProfile {
	return PROFILES[ALIASES[name.trim().toLowerCase()] ?? 'generic'];
}

/** Returns the first capture group that participated in the match. */
export function firstCapture(match: RegExpMatchArray): string | undefined {
	return match.slice(1).find((group) => group !== undefined && group !== '');
}
