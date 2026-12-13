import { savedGraphqlSchemaEntrySchema, slugSchema } from '@mandor/schema';
import { z } from 'zod';

import { resultSchema } from '../result/result-schema.js';

/** The schemas a workspace keeps, by name: the list never carries an SDL. */
export const savedGraphqlSchemaListRequestSchema = z.object({ workspaceId: slugSchema });
export const savedGraphqlSchemaListResultSchema = resultSchema(
    z.array(savedGraphqlSchemaEntrySchema),
);

export type SavedGraphqlSchemaListRequest = z.infer<typeof savedGraphqlSchemaListRequestSchema>;
