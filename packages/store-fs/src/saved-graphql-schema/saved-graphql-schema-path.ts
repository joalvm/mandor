import { join } from 'node:path';

import { assertSegment } from '@mandor/schema';

import { workspaceDir } from '../workspace/workspace-path.js';

const SCHEMAS_DIR = 'graphql-schemas';

/**
 * One schema, two files: its name in a `.yaml`, and the SDL in a `.graphql` beside it, byte for
 * byte what arrived, so a schema reads in any editor and diffs line by line.
 */
export type SavedGraphqlSchemaFiles = { yaml: string; sdl: string };

/** The folder that holds the GraphQL schemas of a workspace. */
export function savedGraphqlSchemasDir(root: string, workspaceId: string): string {
    return join(workspaceDir(root, workspaceId), SCHEMAS_DIR);
}

/** The two files of one schema. Both ids are validated before they reach `join`. */
export function savedGraphqlSchemaFiles(
    root: string,
    workspaceId: string,
    id: string,
): SavedGraphqlSchemaFiles {
    const dir = savedGraphqlSchemasDir(root, workspaceId);

    assertSegment(id);

    return { yaml: join(dir, `${id}.yaml`), sdl: join(dir, `${id}.graphql`) };
}
