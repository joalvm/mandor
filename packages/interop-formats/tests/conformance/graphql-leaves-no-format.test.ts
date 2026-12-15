import {
    type InteropFormat,
    type OutlineNode,
    type WorkspaceData,
    workspaceOutline,
} from '@mandor/interop-core';
import { describe, expect, it } from 'vitest';

import {
    asyncapiFormat,
    brunoFormat,
    insomniaFormat,
    mandorFormatFor,
    openapiFormat,
    postmanFormat,
} from '../../src/index.js';

const WORKSPACE: WorkspaceData = {
    name: 'Pasarela',
    connections: [
        {
            id: 'estrellas',
            name: 'Estrellas',
            transport: 'graphql',
            url: 'wss://api.test/graphql',
            headers: [],
            environmentId: null,
        },
    ],
    environments: [],
    globals: [],
    docs: [],
    collections: [
        {
            name: 'Operaciones',
            settings: { variables: [], headers: [] },
            folders: [],
            items: [
                {
                    kind: 'operation',
                    name: 'contar',
                    tags: [],
                    body: { graphql: { query: 'subscription { count }' } },
                },
            ],
        },
    ],
};

function reasonsIn(format: InteropFormat): (OutlineNode['reason'] | 'writes')[] {
    const [connection, collection] = workspaceOutline(
        WORKSPACE,
        format.unwritten,
        format.unkept,
    ).filter(({ kind }) => kind !== 'settings');

    return [connection, collection?.children[0]].map((node) => node?.reason ?? 'writes');
}

describe('the GraphQL of Realtime in the formats of the exchange', () => {
    it.each([
        ['AsyncAPI', asyncapiFormat],
        ['Insomnia', insomniaFormat],
        ['Bruno', brunoFormat],
    ])('does not leave in %s, which has no GraphQL over a socket, and says so', (_name, format) => {
        expect(reasonsIn(format)).toEqual(['noGraphqlSockets', 'noGraphqlOperations']);
    });

    it('does not leave in a format that has no connections or no messages, for that reason', () => {
        expect(reasonsIn(postmanFormat)).toEqual(['noConnections', 'messagesNotHttp']);
        expect(reasonsIn(openapiFormat)[1]).toBe('messagesNotHttp');
    });

    it('leaves whole in the bundle of Mandor, which is the app writing for itself', () => {
        expect(reasonsIn(mandorFormatFor('async'))).toEqual(['writes', 'writes']);
    });
});
