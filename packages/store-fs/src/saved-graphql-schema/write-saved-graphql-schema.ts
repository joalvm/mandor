import { mkdir } from 'node:fs/promises';

import {
    newId,
    savedGraphqlSchemaFileSchema,
    type ItemOrigin,
    type SavedGraphqlSchema,
    type SavedGraphqlSchemaEntry,
} from '@mandor/schema';

import { atomicWrite } from '../disk/atomic-write.js';
import { documentOf } from '../disk/document-of.js';
import { fileExists } from '../disk/file-exists.js';
import { FileReadError } from '../disk/file-read-error.js';
import { readDocument } from '../disk/read-document.js';
import { writeDocument } from '../disk/write-document.js';
import {
    parseSavedGraphqlSchemaFile,
    readSavedGraphqlSchemaFile,
} from './saved-graphql-schema-file.js';
import { savedGraphqlSchemaFiles, savedGraphqlSchemasDir } from './saved-graphql-schema-path.js';

/**
 * What a write asks for. Without an id it is a new schema, with an id minted here; with one it
 * replaces the SDL of a schema that is there, and keeps its name unless another one comes.
 */
export type SavedGraphqlSchemaWrite =
    | { id?: undefined; name: string; sdl: string }
    | { id: string; name?: string | undefined; sdl: string };

/** Writes one schema and answers with what a list would show of it. */
export async function writeSavedGraphqlSchema(
    root: string,
    workspaceId: string,
    write: SavedGraphqlSchemaWrite,
): Promise<SavedGraphqlSchemaEntry> {
    const schema =
        write.id === undefined
            ? { id: newId(), name: write.name, sdl: write.sdl }
            : await replacing(root, workspaceId, write);

    await putSavedGraphqlSchema(root, workspaceId, schema);

    return { id: schema.id, name: schema.name };
}

/** The schema a replace leaves: the one that is there, with the new SDL and maybe a new name. */
async function replacing(
    root: string,
    workspaceId: string,
    write: { id: string; name?: string | undefined; sdl: string },
): Promise<SavedGraphqlSchema> {
    const files = savedGraphqlSchemaFiles(root, workspaceId, write.id);
    const { value } = await readSavedGraphqlSchemaFile(files, write.id);

    return { id: write.id, name: write.name ?? value.name, sdl: write.sdl };
}

/**
 * Writes the two files of a schema with this id, whether or not they are there yet. The SDL goes
 * first: a cut between the two leaves a `.graphql` nobody lists, never a `.yaml` that points at
 * nothing. The `.yaml` is edited inside its own document, so comments and the keys this version
 * does not know survive; the import that wrote it is kept unless another one claims it.
 */
export async function putSavedGraphqlSchema(
    root: string,
    workspaceId: string,
    schema: SavedGraphqlSchema,
): Promise<void> {
    const files = savedGraphqlSchemaFiles(root, workspaceId, schema.id);
    const changes = changesOf(schema.name, schema.origin);
    const existing = await readDocument(files.yaml, parseSavedGraphqlSchemaFile);

    if (!existing.ok && (await fileExists(files.yaml))) {
        throw new FileReadError(existing.warning);
    }

    await mkdir(savedGraphqlSchemasDir(root, workspaceId), { recursive: true });
    await atomicWrite(files.sdl, schema.sdl);
    await writeDocument(files.yaml, existing.ok ? existing.document : documentOf({}), changes);
}

/** The keys of the `.yaml` a write sets, validated: an origin left out is not taken away. */
function changesOf(name: string, origin: ItemOrigin | undefined): Record<string, unknown> {
    return savedGraphqlSchemaFileSchema.parse(origin === undefined ? { name } : { name, origin });
}
