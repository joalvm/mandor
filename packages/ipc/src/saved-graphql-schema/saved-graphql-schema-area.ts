import type { SavedGraphqlSchema, SavedGraphqlSchemaEntry } from '@mandor/schema';

import type { Empty, Result } from '../result/result.js';
import type { SavedGraphqlSchemaDeleteRequest } from './saved-graphql-schema-delete.js';
import type { SavedGraphqlSchemaImportRequest } from './saved-graphql-schema-import.js';
import type { SavedGraphqlSchemaListRequest } from './saved-graphql-schema-list.js';
import type { SavedGraphqlSchemaReadRequest } from './saved-graphql-schema-read.js';
import type { SavedGraphqlSchemaRenameRequest } from './saved-graphql-schema-rename.js';

/** The GraphQL schemas a workspace keeps, in either app: each write leaves its commit. */
export type SavedGraphqlSchemaArea = {
    /** The schemas by name; a list never pays for an SDL. */
    list: (input: SavedGraphqlSchemaListRequest) => Promise<Result<SavedGraphqlSchemaEntry[]>>;
    read: (input: SavedGraphqlSchemaReadRequest) => Promise<Result<SavedGraphqlSchema>>;
    /** Asks for a file with the dialog of the system and keeps it; `null`: no file was chosen. */
    import: (
        input: SavedGraphqlSchemaImportRequest,
    ) => Promise<Result<SavedGraphqlSchemaEntry | null>>;
    rename: (input: SavedGraphqlSchemaRenameRequest) => Promise<Result<Empty>>;
    delete: (input: SavedGraphqlSchemaDeleteRequest) => Promise<Result<Empty>>;
};
