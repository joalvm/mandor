import { savedGraphqlSchemaEntrySchema, slugSchema } from '@mandor/schema';
import { z } from 'zod';

import { resultSchema } from '../result/result-schema.js';

/**
 * Main asks the system for a file and keeps the schema it holds. No path crosses: the window names
 * the workspace, and the schema to replace when it is one that is there.
 */
export const savedGraphqlSchemaImportRequestSchema = z.object({
    workspaceId: slugSchema,
    replaceId: slugSchema.optional(),
});

/** What the list shows of the schema kept; `null` when nobody chose a file. */
export const savedGraphqlSchemaImportResultSchema = resultSchema(
    savedGraphqlSchemaEntrySchema.nullable(),
);

export type SavedGraphqlSchemaImportRequest = z.infer<typeof savedGraphqlSchemaImportRequestSchema>;
