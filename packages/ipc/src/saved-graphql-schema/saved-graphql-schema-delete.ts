import { slugSchema } from '@mandor/schema';
import { z } from 'zod';

export const savedGraphqlSchemaDeleteRequestSchema = z.object({
    workspaceId: slugSchema,
    id: slugSchema,
});

export type SavedGraphqlSchemaDeleteRequest = z.infer<typeof savedGraphqlSchemaDeleteRequestSchema>;
