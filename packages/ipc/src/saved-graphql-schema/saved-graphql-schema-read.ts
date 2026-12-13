import { savedGraphqlSchemaSchema, slugSchema } from '@mandor/schema';
import { z } from 'zod';

import { resultSchema } from '../result/result-schema.js';

/** One schema with its SDL whole, as it sits on disk. */
export const savedGraphqlSchemaReadRequestSchema = z.object({
    workspaceId: slugSchema,
    id: slugSchema,
});
export const savedGraphqlSchemaReadResultSchema = resultSchema(savedGraphqlSchemaSchema);

export type SavedGraphqlSchemaReadRequest = z.infer<typeof savedGraphqlSchemaReadRequestSchema>;
