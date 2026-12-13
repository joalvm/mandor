import { documentYamlOf, fingerprintOf } from '@mandor/interop-core';
import { describe, expect, it } from 'vitest';

import { parseMandorDocument } from '../../src/mandor/document/parse-mandor-document.js';
import { documentsOf } from '../../src/mandor/export/documents-of.js';
import { workspaceResourcesOf } from '../../src/mandor/import/workspace-resources.js';
import { SYNC_WORKSPACE } from './support/sample-workspace.js';

const SDL = ['type Query {\r', '\tping: String ', '}', ''].join('\n');
const SAGA = { id: 'saga', name: 'Saga', sdl: SDL };

function textWith(graphqlSchemas: typeof SYNC_WORKSPACE.graphqlSchemas): string {
    return documentYamlOf(documentsOf({ ...SYNC_WORKSPACE, graphqlSchemas }, 'sync')[0]?.document);
}

describe('the GraphQL schemas of a Mandor bundle', () => {
    it('leave with their SDL byte for byte, and without the import that wrote them', () => {
        const origin = { kind: 'mandor' as const, sourceId: 'otra', fingerprint: 'f' };
        const text = textWith([{ ...SAGA, origin }]);

        expect(parseMandorDocument(text, 'sync').graphqlSchemas).toEqual([SAGA]);
        expect(text).not.toContain('otra');
    });

    it('write no key for a workspace that keeps none', () => {
        expect(textWith([])).not.toContain('graphqlSchemas');
        expect(textWith(undefined)).not.toContain('graphqlSchemas');
    });

    it('come back as schemas under the id they left with, claimed by this import', () => {
        const bundle = parseMandorDocument(textWith([SAGA]), 'sync');
        const schema = workspaceResourcesOf(bundle, 'Tienda').at(-1);

        expect(schema).toEqual({
            place: 'graphql-schema',
            itemKind: null,
            route: 'saga',
            name: 'Saga',
            fields: { name: 'Saga', sdl: SDL },
            origin: {
                kind: 'mandor',
                sourceId: 'Tienda',
                fingerprint: fingerprintOf({ name: 'Saga', sdl: SDL }),
            },
            degradations: [],
        });
    });
});
