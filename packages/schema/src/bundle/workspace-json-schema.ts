import { z } from 'zod';

import { WORKSPACE_SCHEMA_ID } from './bundle-format.js';
import { workspaceDocumentSchema } from './workspace-document-schema.js';

const TITLE = 'Mandor workspace file';

const DESCRIPTION =
    'A workspace of Mandor Request or Mandor Realtime in one file, as the apps export it and ' +
    'import it. A key this schema does not list is ignored by the apps, not refused.';

/**
 * The contract of the workspace file as a JSON Schema of Draft 7, written from the schema the
 * reader checks with and never by hand: what the reader refuses, this refuses. It is the view of
 * what a person writes (a key with a default may be left out), and the folders that hang from
 * folders are definitions its references point at, so it is one document with no other file.
 * A part of the contract JSON Schema cannot say fails here, which is the signal to change the
 * schema of the reader.
 */
export function workspaceJsonSchema(): Record<string, unknown> {
    const { $schema, ...contract } = z.toJSONSchema(workspaceDocumentSchema, {
        io: 'input',
        target: 'draft-07',
    });

    return {
        $schema,
        $id: WORKSPACE_SCHEMA_ID,
        title: TITLE,
        description: DESCRIPTION,
        ...contract,
    };
}

/** The text of the schema as it is published: four spaces, and a line break at the end. */
export function workspaceJsonSchemaText(): string {
    return `${JSON.stringify(workspaceJsonSchema(), null, 4)}\n`;
}
