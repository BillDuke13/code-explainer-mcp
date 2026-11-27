import { describe, expect, it } from 'vitest';
import { resolveLanguage } from '../../src/analysis/languages';
import { renderStructureDiagram } from '../../src/analysis/structure-diagram';

const js = resolveLanguage('javascript');

describe('renderStructureDiagram', () => {
	it('reports when nothing is declared', () => {
		expect(renderStructureDiagram('', js)).toBe('(no declarations found)');
	});

	it('lists each standalone class exactly once', () => {
		const diagram = renderStructureDiagram('class Alpha {}\nclass Beta {}', js);
		expect(diagram.match(/Alpha/g)).toHaveLength(1);
		expect(diagram.match(/Beta/g)).toHaveLength(1);
	});

	it('nests subclasses under a parent declared in the snippet', () => {
		const code = 'class Animal {}\nclass Dog extends Animal {}\nclass Puppy extends Dog {}';
		expect(renderStructureDiagram(code, js)).toBe(['Classes', '  Animal', '  └─ Dog', '     └─ Puppy'].join('\n'));
	});

	it('keeps classes whose parent is not in the snippet', () => {
		expect(renderStructureDiagram('class Widget extends Base {}', js)).toBe(['Classes', '  Widget (extends Base)'].join('\n'));
	});

	it('shows calls between top-level functions', () => {
		const code = 'function load() { return parse(read()); }\nfunction parse(x) { return x; }\nfunction read() { return 1; }';
		expect(renderStructureDiagram(code, js)).toBe(['Functions', '  load -> parse, read', '  parse', '  read'].join('\n'));
	});

	it('does not treat a longer identifier as a call', () => {
		const code = 'function add(a, b) { return a + b; }\nfunction main() { return padd(1); }';
		expect(renderStructureDiagram(code, js)).toBe(['Functions', '  add', '  main'].join('\n'));
	});

	it('truncates long dependency lists', () => {
		const code = ['a', 'b', 'c', 'd', 'e'].map((name) => `import '${name}';`).join('\n');
		expect(renderStructureDiagram(code, js)).toBe(['Dependencies', '  a', '  b', '  c', '  (+2 more)'].join('\n'));
	});
});
