import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';

/** What the schemas kept for one workspace may weigh together on disk. */
const GRAPHQL_SCHEMAS_BYTES = 256 * 1024 * 1024;

/** A kept schema, by its file: a sha-256 named it. Temporaries of a write are not schemas. */
const SCHEMA_FILE = /^[0-9a-f]{64}\.json$/;

/** One kept schema, with what it weighs and when it was last read or written. */
type Kept = { path: string; bytes: number; usedMs: number };

async function keptAt(path: string): Promise<Kept> {
    const { size, mtimeMs } = await stat(path);

    return { path, bytes: size, usedMs: mtimeMs };
}

/**
 * Keeps the schemas of a workspace under their budget: the one just written always stays, then
 * the others from the one read or written last, and those that no longer fit go. A schema that
 * went is asked of its server again, as one never kept.
 */
export async function pruneGraphqlSchemas(
    dir: string,
    written: string,
    budget = GRAPHQL_SCHEMAS_BYTES,
): Promise<void> {
    const names = (await readdir(dir)).filter((name) => SCHEMA_FILE.test(name));
    const kept = await Promise.all(names.map((name) => keptAt(join(dir, name))));
    const others = kept
        .filter(({ path }) => path !== written)
        .sort((one, other) => other.usedMs - one.usedMs);
    const gone: string[] = [];
    let bytes = (await keptAt(written)).bytes;

    for (const file of others) {
        bytes += file.bytes;

        if (bytes > budget) {
            gone.push(file.path);
        }
    }

    await Promise.all(gone.map((path) => rm(path, { force: true })));
}
