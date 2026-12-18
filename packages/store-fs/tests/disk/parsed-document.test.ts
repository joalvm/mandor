import { describe, expect, it } from 'vitest';

import { parsedDocument } from '../../src/disk/parsed-document.js';
import { timeBudget } from '../../../../tools/workspace/coverage-clock.mjs';

describe('the YAML document of a text (parsed-document)', () => {
    it('gives the document of a text that parses', () => {
        expect(parsedDocument('a: 1\n').get('a')).toBe(1);
    });

    it('throws the first syntax error instead of leaving it in the document', () => {
        expect(() => parsedDocument('a: [1, 2\nb: : :')).toThrow();
    });

    it('throws for a key held twice, as a file it cannot trust', () => {
        expect(() => parsedDocument('a: 1\na: 2\n')).toThrow('Map keys must be unique');
    });

    /** A file comes down from an origin like any other: a big map of it must not stop main. */
    it('reads a map of a hundred thousand keys in a few seconds at most', () => {
        const lines = Array.from({ length: 100_000 }, (_, index) => `  k${String(index)}: 1`);
        const started = performance.now();

        expect(parsedDocument(`x:\n${lines.join('\n')}\n`).getIn(['x', 'k99999'])).toBe(1);
        expect(performance.now() - started).toBeLessThan(timeBudget(5_000));
    });
});
