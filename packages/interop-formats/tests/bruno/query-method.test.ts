import { describe, expect, it } from 'vitest';

import { brunoCodec } from '../../src/bruno/bruno-codec.js';
import { QUERY_BODY, queryAfter } from '../support/query-item.js';

describe('a QUERY request through the files of Bruno', () => {
    it('comes back as a QUERY with the same URL and the same JSON body', async () => {
        expect(await queryAfter(brunoCodec)).toEqual({
            method: 'QUERY',
            url: 'https://h.test/search',
            body: { type: 'json', content: QUERY_BODY },
        });
    });
});
