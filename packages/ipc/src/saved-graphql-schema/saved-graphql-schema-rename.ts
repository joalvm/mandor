import { entityNameSchema, slugSchema } from '@mandor/schema';
import { z } from 'zod';

/** The schema and the name it takes; its id and its SDL stay where they are. */
export const savedGraphqlSchemaRenameRequestSchema = z.object({
    workspaceId: slugSchema,
    id: slugSchema,
    name: entityNameSchema,
});

export type SavedGraphqlSchemaRenameRequest = z.infer<typeof savedGraphqlSchemaRenameRequestSchema>;
