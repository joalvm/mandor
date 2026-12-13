import { connectionUrlSchema, slugSchema } from '@mandor/schema';
import { z } from 'zod';

/**
 * The schema of the server a connection dials, asked by the url as it is written and the
 * environment it dials with: main resolves both, as `ws:open` does, and the answer is kept under
 * what they resolve to. It reads what is kept, or asks the open socket for it again; the window
 * never sees a resolved url.
 */
export const wsGraphqlSchemaRequestSchema = z
    .object({
        connectionId: slugSchema,
        workspaceId: slugSchema,
        environmentId: slugSchema.nullable(),
        url: connectionUrlSchema,
    })
    .strict();

export type WsGraphqlSchemaRequest = z.infer<typeof wsGraphqlSchemaRequestSchema>;
