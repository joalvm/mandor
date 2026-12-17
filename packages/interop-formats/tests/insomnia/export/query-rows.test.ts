import { describe, expect, it } from 'vitest';

import { queryRowsOf } from '../../../src/insomnia/export/query-rows.js';

describe('the query rows of an Insomnia document', () => {
    it('writes a `+` as the space it means and leaves an escaped one', () => {
        expect(queryRowsOf([{ key: 'q', value: 'a+b%2B', enabled: true }])).toEqual([
            { name: 'q', value: 'a%20b%2B' },
        ]);
    });
});
