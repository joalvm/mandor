import { describe, expect, it } from 'vitest';

import { linesOf } from '../../../src/bruno/import/request-lines.js';

describe('the rows of a table as lines of a request', () => {
    it('keeps the note of a row, and leaves the field out of one with none', () => {
        expect(
            linesOf([
                { name: 'a', value: '1', description: 'Qué es', disabled: false },
                { name: 'b', value: '2', description: '', disabled: false },
            ]),
        ).toEqual([
            { key: 'a', value: '1', enabled: true, description: 'Qué es' },
            { key: 'b', value: '2', enabled: true },
        ]);
    });

    it('keeps a row switched off, switched off', () => {
        expect(linesOf([{ name: 'a', value: '1', description: '', disabled: true }])).toEqual([
            { key: 'a', value: '1', enabled: false },
        ]);
    });
});
