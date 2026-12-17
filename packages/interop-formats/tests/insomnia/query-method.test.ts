import { describe, expect, it } from 'vitest';

import { insomniaCodec } from '../../src/insomnia/insomnia-codec.js';
import { QUERY_BODY, queryAfter } from '../support/query-item.js';

describe('a QUERY request through the files of Insomnia', () => {
    it('comes back as a QUERY with the same URL and the same JSON body', async () => {
        expect(await queryAfter(insomniaCodec)).toEqual({
            method: 'QUERY',
            url: 'https://h.test/search',
            body: { type: 'json', content: QUERY_BODY },
        });
    });
});
