import { definedOnly } from '@mandor/interop-core';
import { foldImportedScripts, requestScriptsSchema } from '@mandor/schema';

/**
 * The body of an item of a workspace file as the import takes it: what an older bundle kept
 * beside its scripts joins them, after the own text of each moment, and an own list it cannot
 * read gives way to what it joins.
 */
export function bundleItemBody(body: Record<string, unknown>): Record<string, unknown> {
    if (!('importedScripts' in body)) {
        return body;
    }

    const { importedScripts, ...rest } = body;
    const own = requestScriptsSchema.safeParse(rest['scripts']);

    return definedOnly({ ...rest, scripts: foldImportedScripts(own.data, importedScripts) });
}
