import { savedGraphqlSchemaFileSchema, type SavedGraphqlSchemaFile } from '@mandor/schema';

import { fileExists } from '../disk/file-exists.js';
import { FileReadError } from '../disk/file-read-error.js';
import { type DocumentRead, readDocument } from '../disk/read-document.js';
import { SavedGraphqlSchemaMissingError } from './saved-graphql-schema-missing-error.js';
import type { SavedGraphqlSchemaFiles } from './saved-graphql-schema-path.js';

/** The `.yaml` of a schema as it was read: the document to edit in place, and what it says. */
export type SavedGraphqlSchemaFileRead = Extract<
    DocumentRead<SavedGraphqlSchemaFile>,
    { ok: true }
>;

/** Validates what a `.yaml` of a schema holds. */
export function parseSavedGraphqlSchemaFile(input: unknown): SavedGraphqlSchemaFile {
    return savedGraphqlSchemaFileSchema.parse(input);
}

/**
 * Reads the `.yaml` of a schema that must be there whole. Either file missing is no schema; a
 * `.yaml` that is there and cannot be read is a refusal of its own, because writing over it
 * would lose what it holds.
 */
export async function readSavedGraphqlSchemaFile(
    files: SavedGraphqlSchemaFiles,
    id: string,
): Promise<SavedGraphqlSchemaFileRead> {
    const read = await readDocument(files.yaml, parseSavedGraphqlSchemaFile);
    const whole = (await fileExists(files.yaml)) && (await fileExists(files.sdl));

    if (!whole) {
        throw new SavedGraphqlSchemaMissingError(id);
    }

    if (!read.ok) {
        throw new FileReadError(read.warning);
    }

    return read;
}
