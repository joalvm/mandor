import {
    byName,
    SEGMENT,
    type SavedGraphqlSchema,
    type SavedGraphqlSchemaEntry,
} from '@mandor/schema';

import { namesOrNone } from '../disk/directory-entries.js';
import type { LoadWarning } from '../disk/load-warning.js';
import { readDocument } from '../disk/read-document.js';
import { parseSavedGraphqlSchemaFile } from './saved-graphql-schema-file.js';
import { savedGraphqlSchemaFiles, savedGraphqlSchemasDir } from './saved-graphql-schema-path.js';

const YAML = '.yaml';
const SDL = '.graphql';

/** One schema of the list, and the import that wrote it, which a plan compares against. */
export type ListedSavedGraphqlSchema = SavedGraphqlSchemaEntry & Pick<SavedGraphqlSchema, 'origin'>;

export type ListedSavedGraphqlSchemas = {
    schemas: ListedSavedGraphqlSchema[];
    warnings: LoadWarning[];
};

/**
 * The schemas of a workspace, sorted by name as environments are. Only the `.yaml` files are
 * read: a list never pays for the SDL. An id counts only while both of its files are there, so a
 * cut between two writes leaves nothing on the list, and a file whose name is no id is not one.
 */
export async function listSavedGraphqlSchemas(
    root: string,
    workspaceId: string,
): Promise<ListedSavedGraphqlSchemas> {
    const names = new Set(await namesOrNone(savedGraphqlSchemasDir(root, workspaceId)));
    const ids = [...names]
        .filter((name) => name.endsWith(YAML))
        .map((name) => name.slice(0, -YAML.length))
        .filter((id) => SEGMENT.test(id) && names.has(`${id}${SDL}`));
    const reads = await Promise.all(
        ids.map(async (id) => ({
            id,
            read: await readDocument(
                savedGraphqlSchemaFiles(root, workspaceId, id).yaml,
                parseSavedGraphqlSchemaFile,
            ),
        })),
    );

    return {
        schemas: reads
            .flatMap(({ id, read }) => (read.ok ? [{ id, ...read.value }] : []))
            .toSorted(byName),
        warnings: reads.flatMap(({ read }) => (read.ok ? [] : [read.warning])),
    };
}
