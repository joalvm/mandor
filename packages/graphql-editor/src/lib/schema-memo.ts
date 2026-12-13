import type { GraphqlSchemaCache } from '@mandor/schema';
import type { GraphQLSchema } from 'graphql';

import { versionMemo } from './version-memo.js';

/** How many schemas the window keeps: the servers of a few tabs the person moves between. */
const KEPT = 4;

/** The schemas built so far; `null` is a source that builds no schema. */
const built = versionMemo<GraphQLSchema | null>(KEPT);

/** The schemas kept for a server as they came, one copy for every tab that reads them. */
const answers = versionMemo<GraphqlSchemaCache>(KEPT);

/**
 * The schema of one source at one version, built once and shared by every tab of the window that
 * reads it. Building the schema of a large server takes long enough to feel at every render, so
 * the version names it instead: the app says when the source changed, and the oldest of the four
 * kept leaves when a fifth arrives.
 */
export function memoSchema(
    version: string,
    build: () => GraphQLSchema | null,
): GraphQLSchema | null {
    return built(version, build);
}

/**
 * One copy of what a server answered at one version, whichever tabs read it: each read arrives
 * as a copy of its own, and the first one kept is the one every tab holds.
 */
export function sharedAnswer(version: string, cache: GraphqlSchemaCache): GraphqlSchemaCache {
    return answers(version, () => cache);
}
