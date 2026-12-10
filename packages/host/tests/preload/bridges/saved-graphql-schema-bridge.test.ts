import { CHANNELS } from '@mandor/ipc';
import { describe, expect, it } from 'vitest';

import { createBridgeCall } from '../../../src/preload/bridge-call.js';
import { createSavedGraphqlSchemaBridge } from '../../../src/preload/bridges/saved-graphql-schema-bridge.js';
import { REFUSED, spyBridgeIpc } from '../../../src/testing/spy-bridge-ipc.js';

const SCOPE = { workspaceId: 'tienda' };
const SAGA = { workspaceId: 'tienda', id: 'saga' };

describe('the saved schemas bridge of the preload', () => {
    it('sends every call to the channel that carries its name', async () => {
        const ipc = spyBridgeIpc();
        const bridge = createSavedGraphqlSchemaBridge(createBridgeCall(ipc));

        await bridge.list(SCOPE);
        await bridge.read(SAGA);
        await bridge.import({ ...SCOPE, replaceId: 'saga' });
        await bridge.rename({ ...SAGA, name: 'Saga 2' });
        await bridge.delete(SAGA);

        expect(ipc.calls).toEqual([
            [CHANNELS.savedGraphqlSchemaList, SCOPE],
            [CHANNELS.savedGraphqlSchemaRead, SAGA],
            [CHANNELS.savedGraphqlSchemaImport, { ...SCOPE, replaceId: 'saga' }],
            [CHANNELS.savedGraphqlSchemaRename, { ...SAGA, name: 'Saga 2' }],
            [CHANNELS.savedGraphqlSchemaDelete, SAGA],
        ]);
    });

    it('answers with the schema it validated, and drops what the contract does not carry', async () => {
        const ipc = spyBridgeIpc({
            [CHANNELS.savedGraphqlSchemaRead]: {
                ok: true,
                value: { id: 'saga', name: 'Saga', sdl: 'type Query { a: Int }', origin: {} },
            },
        });
        const bridge = createSavedGraphqlSchemaBridge(createBridgeCall(ipc));

        await expect(bridge.read(SAGA)).resolves.toEqual({
            ok: true,
            value: { id: 'saga', name: 'Saga', sdl: 'type Query { a: Int }' },
        });
    });

    /** The bridge adds no judgement of its own: the refusal of main arrives whole. */
    it('hands back the refusal of main untouched', async () => {
        await expect(
            createSavedGraphqlSchemaBridge(createBridgeCall(spyBridgeIpc())).import(SCOPE),
        ).resolves.toEqual(REFUSED);
    });
});
