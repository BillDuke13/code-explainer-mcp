import { describe, expect, it } from 'vitest';
import { describeComponent } from '../../src/analysis/component-summary';
import { resolveLanguage } from '../../src/analysis/languages';

const js = resolveLanguage('javascript');
const python = resolveLanguage('python');

function describeAt(code: string, marker: string, kind: 'class' | 'function', profile = js): string {
	return describeComponent(code, code.indexOf(marker), kind, profile);
}

describe('describeComponent', () => {
	it('prefers a JSDoc block above the declaration and drops tags', () => {
		const code = '/**\n * Adds two numbers.\n * @param a first\n */\nfunction add(a, b) { return a + b; }';
		expect(describeAt(code, 'function add', 'function')).toBe('Adds two numbers.');
	});

	it('uses line comments directly above the declaration', () => {
		const code = '// Doubles the input.\nfunction double(n) { return n * 2; }';
		expect(describeAt(code, 'function double', 'function')).toBe('Doubles the input.');
	});

	it('ignores a plain block comment above the declaration', () => {
		const code = '/** Unrelated. */\nconst x = 1;\n/* license */\nfunction f(a) { return a; }';
		expect(describeAt(code, 'function f', 'function')).toBe('takes parameters and returns a value');
	});

	it('uses a Python docstring', () => {
		const code = 'def compute(value):\n    """Compute the doubled value."""\n    return value * 2';
		expect(describeAt(code, 'def compute', 'function', python)).toBe('Compute the doubled value.');
	});

	it('does not read a C preprocessor line as a comment', () => {
		const c = resolveLanguage('c');
		const code = '#include <stdio.h>\nint main() { return 0; }';
		expect(describeAt(code, 'int main', 'function', c)).toBe('returns a value');
	});

	it('infers a summary from keyword signals', () => {
		expect(describeAt('function getUser(id) { return fetch(url); }', 'function', 'function')).toBe('makes network or API calls');
		expect(describeAt('class Store { data = []; }', 'class', 'class')).toBe('holds data or state');
	});

	it('distinguishes subclasses from plain classes', () => {
		expect(describeAt('class Dog extends Animal { bark() {} }', 'class', 'class')).toBe('extends another type');
		expect(describeAt('class Point { x = 0; }', 'class', 'class')).toBe('groups related data and behavior');
	});
});
