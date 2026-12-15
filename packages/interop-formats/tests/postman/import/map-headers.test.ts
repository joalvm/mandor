import { describe, expect, it } from 'vitest';

import { headersOf } from '../../../src/postman/import/map-headers.js';

describe('headersOf', () => {
    it('reads the rows that have a name, and the one switched off stays so', () => {
        expect(
            headersOf({
                header: [
                    { key: 'A', value: '1' },
                    { key: 'B', disabled: true },
                    { key: ' ' },
                    { key: null },
                    {},
                ],
            }),
        ).toEqual([
            { name: 'A', in: 'header', required: false, enabled: true, value: '1' },
            { name: 'B', in: 'header', required: false, enabled: false, value: '' },
        ]);
    });

    it('keeps what the row says it is for, as text or as an object, and no blank one', () => {
        const rows = headersOf({
            header: [
                { key: 'A', value: '1', description: 'La A' },
                { key: 'B', value: '2', description: { content: 'La B', type: 'text/markdown' } },
                { key: 'C', value: '3', description: '  ' },
                { key: 'D', value: '4', description: null },
            ],
        });

        expect(rows.map(({ name, description }) => [name, description])).toEqual([
            ['A', 'La A'],
            ['B', 'La B'],
            ['C', undefined],
            ['D', undefined],
        ]);
        expect(rows[2]).not.toHaveProperty('description');
    });

    it('has none for a request with no headers', () => {
        expect(headersOf({})).toEqual([]);
    });
});
