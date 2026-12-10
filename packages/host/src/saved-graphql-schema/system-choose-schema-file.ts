import type { FileFilter } from 'electron';

import { systemOpenDialog } from '../import/system-open-dialog.js';

/** A schema comes as SDL, by any of the extensions it goes by, or as the JSON of an introspection. */
const FILTERS: readonly FileFilter[] = [
    { name: 'GraphQL', extensions: ['graphql', 'graphqls', 'gql'] },
    { name: 'JSON', extensions: ['json'] },
];

/** The open dialog of the system for one schema file: its path, or null if none was picked. */
export async function systemChooseSchemaFile(): Promise<string | null> {
    const picked = await systemOpenDialog(FILTERS)('file');

    return picked?.[0] ?? null;
}
