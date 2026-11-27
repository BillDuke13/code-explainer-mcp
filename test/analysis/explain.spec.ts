import { describe, expect, it } from 'vitest';
import { MAX_LISTED_DECLARATIONS } from '../../src/analysis/declarations';
import { explainCode } from '../../src/analysis/explain';

describe('explainCode', () => {
	it('renders the full report for a small JavaScript function', () => {
		expect(explainCode('function add(a, b) { return a + b; }', 'javascript')).toBe(
			[
				'# javascript code analysis',
				'',
				'## Structure',
				'```text',
				'Functions',
				'  add',
				'```',
				'',
				'## Purpose',
				'No dominant concern detected; likely general-purpose logic.',
				'',
				'## Classes',
				'None detected.',
				'',
				'## Functions',
				'- `add`: takes parameters and returns a value',
				'',
			].join('\n'),
		);
	});

	it('lists Python classes and methods', () => {
		const code = ['class Animal:', '    def speak(self):', '        return "noise"', '', 'def greet(name):', '    return name'].join('\n');
		const report = explainCode(code, 'python');
		expect(report).toContain('## Classes\n- `Animal`:');
		expect(report).toContain('- `speak`:');
		expect(report).toContain('- `greet`:');
	});

	it('handles empty input', () => {
		const report = explainCode('', 'javascript');
		expect(report).toContain('(no declarations found)');
		expect(report).toContain('## Classes\nNone detected.');
		expect(report).toContain('## Functions\nNone detected.');
	});

	it('keeps the heading on one line for a multi-line language label', () => {
		expect(explainCode('', 'type\nscript').split('\n')[0]).toBe('# type script code analysis');
	});

	it('caps listed declarations and says how many were left out', () => {
		const code = Array.from({ length: MAX_LISTED_DECLARATIONS + 5 }, (_, i) => `function f${i}() {}`).join('\n');
		const report = explainCode(code, 'javascript');
		expect(report).toContain('- (+5 more not shown)');
		expect(report).toContain('  (+5 more)');
		expect(report).not.toContain(`f${MAX_LISTED_DECLARATIONS}\``);
	});

	// Before the regex anchors, bounds, and caps these inputs took seconds; the budget leaves wide headroom.
	it.each([
		['unbalanced parentheses', 'a('.repeat(50_000), 'go'],
		['one long word', 'a'.repeat(100_000), 'go'],
		['a run of spaces', ' '.repeat(100_000), 'java'],
		['unclosed function bodies', 'function a() {'.repeat(7_000), 'javascript'],
		['unclosed Python class headers', 'class A('.repeat(12_500), 'python'],
	])('stays fast on %s', (_, code, language) => {
		const start = performance.now();
		explainCode(code, language);
		expect(performance.now() - start).toBeLessThan(1_000);
	});
});
