import { describe, expect, it } from 'vitest';

import { FormatError } from '../../src/format/format-error.js';
import { parseGraphqlRequestItem } from '../../src/request/parse-graphql-request-item.js';

describe('reading the GraphQL request of an item', () => {
    it('reads the operation, the saved schema and the envelope, without the kind', () => {
        const body = {
            url: 'https://api.test/graphql',
            graphql: { query: 'query Hero { hero }', variables: '{"id":1}', operationName: 'Hero' },
            schema: 'github',
        };
        const read = parseGraphqlRequestItem({ kind: 'graphql', name: 'Hero', tags: [], body });

        expect(read).toMatchObject({
            name: 'Hero',
            url: 'https://api.test/graphql',
            graphql: { query: 'query Hero { hero }', variables: '{"id":1}', operationName: 'Hero' },
            schema: 'github',
        });
        expect('kind' in read).toBe(false);
    });

    /** A file of a release before the kind had its own: POST with a GraphQL body is a GraphQL request. */
    it('reads an old request of HTTP with a GraphQL body sent by POST as one', () => {
        const body = {
            method: 'POST',
            url: 'https://api.test/graphql',
            body: { type: 'graphql', query: '{ hero }', variables: '' },
        };

        expect(
            parseGraphqlRequestItem({ kind: 'request', name: 'Old', tags: [], body }),
        ).toMatchObject({ graphql: { query: '{ hero }' } });
    });

    it('refuses a request of HTTP and any item that is not sent', () => {
        const http = { kind: 'request', name: 'x', tags: [], body: { url: 'https://api.test/' } };

        expect(() => parseGraphqlRequestItem(http)).toThrow(FormatError);
        expect(() =>
            parseGraphqlRequestItem({ kind: 'note', name: 'x', tags: [], body: {} }),
        ).toThrow();
    });
});
