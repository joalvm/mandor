import { describe, expect, it } from 'vitest';

import { harCodec } from '../../src/har/har-codec.js';
import { QUERY_BODY, requestOf } from '../support/query-item.js';

const RECORDING = JSON.stringify({
    log: {
        entries: [
            {
                request: {
                    method: 'QUERY',
                    url: 'https://h.test/search',
                    headers: [],
                    postData: { mimeType: 'application/json', text: QUERY_BODY },
                },
            },
        ],
    },
});

describe('a QUERY request recorded in a HAR', () => {
    it('is imported as a QUERY with the same URL and the same JSON body', async () => {
        const read = await harCodec.read([{ path: 'search.har', text: RECORDING }], 'workspace');

        expect(requestOf(read)).toEqual({
            method: 'QUERY',
            url: 'https://h.test/search',
            body: { type: 'json', content: QUERY_BODY },
        });
    });
});
