import { describe, expect, it } from 'vitest';

import { failure } from '../../src/index.js';
import { createFakeBridge } from '../../src/testing/fake-bridge.js';

const SCOPE = { workspaceId: 'tienda' };

describe('the saved-graphql-schema area of the bridge', () => {
    it('answers every channel of the contract, and nothing else', async () => {
        const bridge = createFakeBridge();

        expect(await bridge.savedGraphqlSchemas.list(SCOPE)).toEqual({ ok: true, value: [] });
        expect(Object.keys(bridge.savedGraphqlSchemas).sort()).toEqual([
            'delete',
            'import',
            'list',
            'read',
            'rename',
        ]);
    });

    it('carries a refusal back with its code', async () => {
        const bridge = createFakeBridge({
            savedGraphqlSchemas: {
                import: () => Promise.resolve(failure('graphql-schema-invalid', 'no es SDL')),
            },
        });

        expect(await bridge.savedGraphqlSchemas.import(SCOPE)).toEqual({
            ok: false,
            error: { code: 'graphql-schema-invalid', message: 'no es SDL' },
        });
    });
});
