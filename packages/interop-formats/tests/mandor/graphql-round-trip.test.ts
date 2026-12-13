import { documentYamlOf, fingerprintOf } from '@mandor/interop-core';
import type { CollectionItem, Connection } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { parseMandorDocument } from '../../src/mandor/document/parse-mandor-document.js';
import { documentsOf } from '../../src/mandor/export/documents-of.js';
import { collectionResourcesOf } from '../../src/mandor/import/collection-resources.js';
import { workspaceResourcesOf } from '../../src/mandor/import/workspace-resources.js';
import { ASYNC_WORKSPACE } from './support/sample-workspace.js';

const GRAPHQL = {
    protocol: 'graphql-transport-ws',
    connectionParams: '{"token":"{{token}}"}',
    ackTimeoutMs: 5000,
    schema: 'estrellas',
} as const;

const CONNECTION: Connection = {
    id: 'estrellas',
    name: 'Estrellas',
    transport: 'graphql',
    url: 'wss://api.test/graphql',
    headers: [],
    environmentId: null,
    graphql: GRAPHQL,
};

const OPERATION: CollectionItem = {
    kind: 'operation',
    name: 'contar',
    tags: ['vivo'],
    body: {
        graphql: {
            query: 'subscription Contar($hasta: Int!) { count(to: $hasta) }',
            variables: '{ "hasta": 3 }',
            operationName: 'Contar',
        },
        description: 'Cuenta hasta tres',
    },
};

const WORKSPACE = {
    ...ASYNC_WORKSPACE,
    connections: [CONNECTION],
    collections: [
        {
            name: 'Operaciones',
            settings: { variables: [], headers: [] },
            folders: [],
            items: [OPERATION],
        },
    ],
};

function bundleOf(): ReturnType<typeof parseMandorDocument> {
    const [file] = documentsOf(WORKSPACE, 'async');

    return parseMandorDocument(documentYamlOf(file?.document), 'async');
}

describe('the GraphQL of Realtime in a Mandor bundle', () => {
    it('keeps a connection with its GraphQL settings as they were written', () => {
        expect(bundleOf().connections).toEqual([CONNECTION]);
    });

    it('keeps an operation whole, with its query, its variables and its notes', () => {
        const [collection] = bundleOf().collections;

        expect(collection?.items).toEqual([
            {
                kind: OPERATION.kind,
                name: OPERATION.name,
                tags: OPERATION.tags,
                body: OPERATION.body,
            },
        ]);
    });

    it('comes back as a connection and an item of its own kind, claimed by this import', () => {
        const bundle = bundleOf();
        const connection = workspaceResourcesOf(bundle, 'Pasarela').find(
            ({ place }) => place === 'connection',
        );
        const operation = collectionResourcesOf(bundle, 'Pasarela').find(
            ({ place }) => place === 'item',
        );

        expect(connection?.fields).toMatchObject({ transport: 'graphql', graphql: GRAPHQL });
        expect(operation).toMatchObject({
            itemKind: 'operation',
            name: 'contar',
            fields: { ...OPERATION.body, tags: ['vivo'] },
            origin: {
                kind: 'mandor',
                sourceId: 'Pasarela',
                fingerprint: fingerprintOf({
                    name: 'contar',
                    ...OPERATION.body,
                    tags: ['vivo'],
                }),
            },
        });
    });
});
