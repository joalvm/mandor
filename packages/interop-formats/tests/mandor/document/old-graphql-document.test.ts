import { describe, expect, it } from 'vitest';
import { stringify } from 'yaml';

import { MandorParseError } from '../../../src/mandor/document/mandor-parse-error.js';
import { parseMandorDocument } from '../../../src/mandor/document/parse-mandor-document.js';

const OLD_GRAPHQL = {
    kind: 'request',
    name: 'Pets',
    body: {
        method: 'POST',
        url: '{{api}}/graphql',
        body: { type: 'graphql', query: '{ pets { id } }', variables: '' },
    },
};

/** A file of the second version that a release before GraphQL had a kind of its own could write. */
function textWith(item: unknown): string {
    return stringify({
        mandor: 'workspace',
        formatVersion: 1,
        app: 'sync',
        workspace: { name: 'Tienda' },
        collections: [{ name: 'Pets', items: [item] }],
    });
}

describe('a file of the current version with a GraphQL request as an older release wrote it', () => {
    it('is read, and the request stays as the file wrote it for the import to convert', () => {
        const bundle = parseMandorDocument(textWith(OLD_GRAPHQL), 'sync');

        expect(bundle.collections[0]?.items[0]).toEqual({ ...OLD_GRAPHQL, tags: [] });
    });

    it('is read when it was not sent by POST either', () => {
        const put = { ...OLD_GRAPHQL, body: { ...OLD_GRAPHQL.body, method: 'PUT' } };

        expect(parseMandorDocument(textWith(put), 'sync').collections[0]?.items[0]).toEqual({
            ...put,
            tags: [],
        });
    });

    it('is still refused when something else in it is wrong', () => {
        const wrong = { ...OLD_GRAPHQL, body: { ...OLD_GRAPHQL.body, url: 5 } };

        expect(() => parseMandorDocument(textWith(wrong), 'sync')).toThrow(MandorParseError);
    });
});
