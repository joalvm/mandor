import type { GraphQLSchema } from 'graphql';

/** How many built schemas the window keeps: the servers of a few tabs the person moves between. */
const KEPT = 4;

/** The schemas built so far, oldest first; `null` is a source that builds no schema. */
const built = new Map<string, GraphQLSchema | null>();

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
    const kept = built.get(version);

    if (kept !== undefined) {
        built.delete(version);
        built.set(version, kept);

        return kept;
    }

    const schema = build();

    built.set(version, schema);

    for (const oldest of [...built.keys()].slice(0, Math.max(0, built.size - KEPT))) {
        built.delete(oldest);
    }

    return schema;
}
