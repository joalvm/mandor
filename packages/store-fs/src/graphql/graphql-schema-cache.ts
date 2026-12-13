import { mkdir, readFile, utimes } from 'node:fs/promises';

import { graphqlSchemaCacheSchema, type GraphqlSchemaCache } from '@mandor/schema';

import { atomicWrite } from '../disk/atomic-write.js';
import { inTurn } from '../disk/in-turn.js';
import { graphqlSchemaDir, graphqlSchemaFile } from './graphql-schema-path.js';
import { pruneGraphqlSchemas } from './prune-graphql-schemas.js';

/**
 * The schema kept for a key, or `null`. A file that is gone, cut short or from a later version is
 * the same thing here: nothing is kept, and asking the server again rebuilds it. Reading it marks
 * it used, so the schemas read last are the ones the budget keeps.
 */
export async function readGraphqlSchemaCache(
    root: string,
    workspaceId: string,
    key: string,
): Promise<GraphqlSchemaCache | null> {
    try {
        const file = graphqlSchemaFile(root, workspaceId, key);
        const now = new Date();

        await utimes(file, now, now);

        const source = await readFile(file, 'utf8');
        const parsed = graphqlSchemaCacheSchema.safeParse(JSON.parse(source));

        return parsed.success ? parsed.data : null;
    } catch {
        return null;
    }
}

/**
 * Keeps what a server answered. It writes no text of the user: the schema is the server's, in
 * `.mandor/graphql`, which is never committed. The schemas of the workspace stay under their
 * budget: the ones used least go first. One write of the workspace at a time, so a prune never
 * meets a schema half written.
 */
export async function writeGraphqlSchemaCache(
    root: string,
    workspaceId: string,
    key: string,
    cache: GraphqlSchemaCache,
): Promise<void> {
    const dir = graphqlSchemaDir(root, workspaceId);
    const file = graphqlSchemaFile(root, workspaceId, key);

    await inTurn(dir, async () => {
        await mkdir(dir, { recursive: true });
        await atomicWrite(file, JSON.stringify(cache));
        await pruneGraphqlSchemas(dir, file);
    });
}
