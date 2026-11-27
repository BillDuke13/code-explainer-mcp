import { describe, expect, it } from 'vitest';
import { extractBlock, MAX_BLOCK_LENGTH } from '../../src/analysis/blocks';
import { findClasses, findFunctions, findImports, findTopLevelFunctions } from '../../src/analysis/declarations';
import { resolveLanguage } from '../../src/analysis/languages';

describe('resolveLanguage', () => {
	it.each([
		['JavaScript', 'javascript'],
		['ts', 'javascript'],
		['tsx', 'javascript'],
		[' Python ', 'python'],
		['py', 'python'],
		['java', 'java'],
		['C#', 'csharp'],
		['cs', 'csharp'],
		['go', 'generic'],
	])('maps %j to %s', (name, id) => {
		expect(resolveLanguage(name).id).toBe(id);
	});
});

describe('extractBlock', () => {
	it('matches nested braces', () => {
		const code = 'function a() { if (x) { y(); } }\nfunction b() {}';
		expect(extractBlock(code, 0, 'braces')).toBe('function a() { if (x) { y(); } }');
	});

	it('stops an expression-bodied arrow function at its semicolon', () => {
		const code = 'const double = (n) => n * 2;\nfunction later() { return 1; }';
		expect(extractBlock(code, 0, 'braces')).toBe('const double = (n) => n * 2;');
	});

	it('ends a Python block at the first line indented no deeper than the header', () => {
		const code = ['def a():', '    x = 1', '', '    return x', 'def b():', '    pass'].join('\n');
		expect(extractBlock(code, 0, 'indent')).toBe(['def a():', '    x = 1', '', '    return x', ''].join('\n'));
	});

	it('returns the rest of the source when a Python header is the last line', () => {
		expect(extractBlock('def a(): pass', 0, 'indent')).toBe('def a(): pass');
	});

	it('truncates blocks whose braces never close', () => {
		const code = `function a() {${'x'.repeat(MAX_BLOCK_LENGTH * 2)}`;
		expect(extractBlock(code, 0, 'braces')).toHaveLength(MAX_BLOCK_LENGTH);
	});
});

describe('declarations', () => {
	const js = resolveLanguage('javascript');

	it('finds classes with their parent type', () => {
		const classes = findClasses('class Animal {}\nclass Dog extends Animal {}', js);
		expect(classes.map(({ name, parent }) => [name, parent])).toEqual([
			['Animal', undefined],
			['Dog', 'Animal'],
		]);
	});

	it('finds function declarations and arrow functions in source order', () => {
		const code = 'const first = () => 1;\nfunction second() {}\nconst third = (a) => a;';
		expect(findFunctions(code, js).map(({ name }) => name)).toEqual(['first', 'second', 'third']);
	});

	it('finds async and multi-line arrow functions', () => {
		const code = 'const load = async (\n  id\n) => {\n  return id;\n};\nconst ping = async () => 1;';
		expect(findFunctions(code, js).map(({ name }) => name)).toEqual(['load', 'ping']);
	});

	it('finds C-style functions with the generic profile', () => {
		expect(
			findFunctions('int main(void) {\n  return foo(1);\n}\nstatic int foo(int x) { return x; }', resolveLanguage('c')).map(
				({ name }) => name,
			),
		).toEqual(['main', 'foo']);
	});

	it('does not report control-flow keywords as functions', () => {
		const java = resolveLanguage('java');
		const code = 'class A { public void run() { if (ok) { go(); } else if (retry) { again(); } } }';
		expect(findFunctions(code, java).map(({ name }) => name)).toEqual(['run']);
	});

	it('excludes methods from top-level functions', () => {
		const python = resolveLanguage('python');
		const code = ['class Animal:', '    def speak(self):', '        return 1', '', 'def greet(name):', '    return name'].join('\n');
		const classes = findClasses(code, python);
		expect(findTopLevelFunctions(code, python, classes).map(({ name }) => name)).toEqual(['greet']);
	});

	it('collects unique import names', () => {
		const code = "import a from 'a';\nimport { b } from \"./b\";\nimport 'a';";
		expect(findImports(code, js)).toEqual(['a', './b']);
	});

	it('captures module names for languages without a dedicated profile', () => {
		expect(findImports('#include <stdio.h>\nusing System.Text;', resolveLanguage('c'))).toEqual(['stdio.h', 'System.Text']);
	});
});
