import { describe, expect, it } from 'vitest';
import { resolveLanguage } from '../../src/analysis/languages';
import { summarizePurpose } from '../../src/analysis/purpose';

describe('summarizePurpose', () => {
	it('falls back when no signal matches', () => {
		expect(summarizePurpose('x = 1', resolveLanguage('python'))).toBe('No dominant concern detected; likely general-purpose logic.');
	});

	it('describes code that calls an API as a service layer', () => {
		const code = `async function getUser(id) { return fetch('https://api.example.com/users/' + id); }`;
		expect(summarizePurpose(code, resolveLanguage('javascript'))).toBe('Handles network communication, likely as an API or service layer.');
	});

	it('mentions a secondary purpose only with more than one signal', () => {
		const code = 'def test_login():\n    assert login(password, token)\n    expect(mock)';
		expect(summarizePurpose(code, resolveLanguage('python'))).toBe('Tests application behavior. Also: authentication.');
	});

	it('uses language-specific signals', () => {
		const code = 'var ctx = new DbContext(); ctx.SaveChanges();';
		expect(summarizePurpose(code, resolveLanguage('c#'))).toMatch(/^Reads and writes a database/);
	});
});
