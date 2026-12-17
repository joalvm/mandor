import { describe, expect, it } from 'vitest';

import { outsideCode } from '../../src/insomnia/outside-code.js';

function shouted(text: string): string {
    return outsideCode(text, (literal) => literal.toUpperCase());
}

describe('rewriting a text outside its references and tags', () => {
    it('rewrites the whole of a text with no code', () => {
        expect(shouted('a/b c')).toBe('A/B C');
    });

    it('keeps a reference and a tag, and rewrites what is around them', () => {
        expect(shouted('a {{ _.x }} b {% uuid %} c')).toBe('A {{ _.x }} B {% uuid %} C');
    });

    it('keeps code at the start, at the end and next to more code', () => {
        expect(shouted('{{ a }}mid{% b %}{{ c }}')).toBe('{{ a }}MID{% b %}{{ c }}');
    });

    it('keeps code that spans several lines', () => {
        const code = '{% response "body",\n  "req_1" %}';
        const reference = '{{\n  _.host\n}}';

        expect(shouted(`a ${code} b ${reference}`)).toBe(`A ${code} B ${reference}`);
    });

    it('takes braces nobody closes as text', () => {
        expect(shouted('a {{ b')).toBe('A {{ B');
        expect(shouted('a {% b')).toBe('A {% B');
        expect(shouted('{ a }')).toBe('{ A }');
    });

    it('leaves an empty text empty', () => {
        expect(shouted('')).toBe('');
    });
});
