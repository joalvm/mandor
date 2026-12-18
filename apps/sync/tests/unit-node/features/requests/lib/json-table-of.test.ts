import {
    createRequestItem,
    REQUEST_ITEM_KIND,
    type RequestItem,
    type SendableOf,
} from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { jsonTableOf } from '../../../../../src/renderer/features/requests/lib/json-table-of.js';

const QUERY = [{ enabled: true, key: 'room', value: '1' }];
const FIELDS = [{ enabled: true, key: 'user', value: 'ana' }];

function requestOf(parts: Partial<RequestItem>): SendableOf<'request'> {
    return { ...createRequestItem({ name: 'alta' }), ...parts, kind: REQUEST_ITEM_KIND };
}

describe('the tables of a request that have a JSON view', () => {
    it('are the query, in the params, and the fields of an urlencoded body, in the body', () => {
        const request = requestOf({
            body: { fields: FIELDS, type: 'urlencoded' },
            query: QUERY,
        });

        expect(jsonTableOf(request, 'params')).toEqual({ lines: QUERY, table: 'params' });
        expect(jsonTableOf(request, 'body')).toEqual({ lines: FIELDS, table: 'urlencoded' });
    });

    it('are none for a body that is not a table of pairs', () => {
        const request = requestOf({ body: { content: '{}', type: 'json' } });

        expect(jsonTableOf(request, 'body')).toBeUndefined();
    });

    it('are none for the sections that hold no pairs, nor for the headers and the path', () => {
        const request = requestOf({
            headers: [{ enabled: true, key: 'X-Trace', value: '1' }],
            pathParams: [{ enabled: true, key: 'id', value: '1' }],
        });

        for (const section of [
            'auth',
            'doc',
            'headers',
            'path',
            'schema',
            'scripts',
            'settings',
        ] as const) {
            expect(jsonTableOf(request, section)).toBeUndefined();
        }
    });
});
