import { describe, expect, it } from 'vitest';

import { postmanCodec } from '../../src/postman/postman-codec.js';
import { QUERY_BODY, queryAfter } from '../support/query-item.js';

describe('a QUERY request through the files of Postman', () => {
    it('comes back as a QUERY with the same URL and the same JSON body', async () => {
        expect(await queryAfter(postmanCodec)).toEqual({
            method: 'QUERY',
            url: 'https://h.test/search',
            body: { type: 'json', content: QUERY_BODY },
        });
    });
});
