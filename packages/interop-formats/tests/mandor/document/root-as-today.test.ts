import { describe, expect, it } from 'vitest';

import { rootAsToday } from '../../../src/mandor/document/root-as-today.js';

const OPERATION = { type: 'graphql', query: '{ pets { id } }', variables: '' };

/** A request of HTTP as a release before GraphQL had a kind of its own wrote its GraphQL request. */
function oldRequest(method: string): Record<string, unknown> {
    return {
        kind: 'request',
        name: 'Pets',
        tags: ['a'],
        body: { method, url: '{{api}}/graphql', body: OPERATION },
    };
}

/** A root with one collection that holds `items` and `folders`. */
function rootOf(items: unknown[], folders: unknown[] = []): Record<string, unknown> {
    return { app: 'sync', collections: [{ name: 'Pets', items, folders }] };
}

describe('rootAsToday', () => {
    it('reads an old GraphQL request sent by POST as the GraphQL one, and keeps the rest of the item', () => {
        expect(rootAsToday(rootOf([oldRequest('POST')]))).toEqual(
            rootOf([
                {
                    kind: 'graphql',
                    name: 'Pets',
                    tags: ['a'],
                    body: {
                        url: '{{api}}/graphql',
                        graphql: { query: '{ pets { id } }', variables: '' },
                    },
                },
            ]),
        );
    });

    it('reads one sent by another method as a request of HTTP with the JSON it sent', () => {
        expect(rootAsToday(rootOf([oldRequest('PUT')]))).toEqual(
            rootOf([
                {
                    kind: 'request',
                    name: 'Pets',
                    tags: ['a'],
                    body: {
                        method: 'PUT',
                        url: '{{api}}/graphql',
                        body: { type: 'json', content: '{\n    "query": "{ pets { id } }"\n}' },
                    },
                },
            ]),
        );
    });

    it('finds the item at any depth, in the folders of a collection', () => {
        const deep = { name: 'A', folders: [{ name: 'B', items: [oldRequest('POST')] }] };

        expect(JSON.stringify(rootAsToday(rootOf([], [deep])))).toContain('"kind":"graphql"');
    });

    it('leaves as it is what the disk reads as it is, and what is not shaped like a file', () => {
        const plain = { kind: 'request', name: 'List', body: { url: '{{api}}/pets' } };
        const root = {
            collections: [
                7,
                {
                    name: 'Pets',
                    items: [plain, 'text', { kind: 3, body: {} }, { kind: 'request', body: [] }],
                },
                { name: 'Loose', items: 'no list', folders: [null] },
            ],
            environments: [{ name: 'dev' }],
        };

        expect(rootAsToday(root)).toEqual(root);
        expect(rootAsToday({ app: 'sync' })).toEqual({ app: 'sync' });
        expect(rootAsToday({ collections: 'none' })).toEqual({ collections: 'none' });
    });

    it('does not change the root it is given', () => {
        const root = rootOf([oldRequest('POST')]);
        const before = JSON.stringify(root);

        rootAsToday(root);

        expect(JSON.stringify(root)).toBe(before);
    });
});
