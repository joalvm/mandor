import {
    CHANNELS,
    emptyResultSchema,
    savedGraphqlSchemaImportResultSchema,
    savedGraphqlSchemaListResultSchema,
    savedGraphqlSchemaReadResultSchema,
    type CoreBridge,
} from '@mandor/ipc';

import type { BridgeCall } from '../bridge-call.js';

/** The GraphQL schemas of the workspace: list, read, import a file, rename and delete. */
export function createSavedGraphqlSchemaBridge(
    call: BridgeCall,
): CoreBridge['savedGraphqlSchemas'] {
    return {
        list: (input) =>
            call(CHANNELS.savedGraphqlSchemaList, savedGraphqlSchemaListResultSchema, input),
        read: (input) =>
            call(CHANNELS.savedGraphqlSchemaRead, savedGraphqlSchemaReadResultSchema, input),
        import: (input) =>
            call(CHANNELS.savedGraphqlSchemaImport, savedGraphqlSchemaImportResultSchema, input),
        rename: (input) => call(CHANNELS.savedGraphqlSchemaRename, emptyResultSchema, input),
        delete: (input) => call(CHANNELS.savedGraphqlSchemaDelete, emptyResultSchema, input),
    };
}
