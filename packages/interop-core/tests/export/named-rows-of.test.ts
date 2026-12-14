import { describe, expect, it } from 'vitest';

import { describedRowsOf, namedRowsOf } from '../../src/export/named-rows-of.js';

describe('namedRowsOf', () => {
    it('names each row and marks the ones switched off', () => {
        expect(
            namedRowsOf([
                { key: 'limit', value: '10', enabled: true },
                { key: 'debug', value: '1', enabled: false },
            ]),
        ).toEqual([
            { name: 'limit', value: '10' },
            { name: 'debug', value: '1', disabled: true },
        ]);
    });

    it('leaves out a row with no key', () => {
        expect(namedRowsOf([{ key: '', value: 'x', enabled: true }])).toEqual([]);
    });

    it('leaves out what a row says of itself, which a format with no place for it does not keep', () => {
        expect(
            namedRowsOf([{ key: 'a', value: '1', enabled: true, description: 'Qué es' }]),
        ).toEqual([{ name: 'a', value: '1' }]);
    });
});

describe('describedRowsOf', () => {
    it('writes what a row says of itself, and nothing for a row that says nothing', () => {
        expect(
            describedRowsOf([
                { key: 'a', value: '1', enabled: true, description: 'Qué es' },
                { key: 'b', value: '2', enabled: false, description: '' },
                { key: 'c', value: '3', enabled: true },
                { key: '', value: 'x', enabled: true, description: 'Sin nombre' },
            ]),
        ).toEqual([
            { name: 'a', value: '1', description: 'Qué es' },
            { name: 'b', value: '2', disabled: true },
            { name: 'c', value: '3' },
        ]);
    });
});
