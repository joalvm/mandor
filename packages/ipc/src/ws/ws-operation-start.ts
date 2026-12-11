import {
    collectionPathSchema,
    entityNameSchema,
    graphqlBlockSchema,
    slugSchema,
} from '@mandor/schema';
import { z } from 'zod';

/**
 * One GraphQL operation to start on the socket of a connection, as the template the person
 * wrote. Like a frame, it is never resolved in the window: main fills the `{{vars}}` of the
 * environment the socket opened with, so a secret is only ever a string in main.
 *
 * The id is the window's: it names the operation for the server, for the timeline that groups
 * its frames and for the stop that ends it. It is new on every send, since a server closes a
 * socket that repeats one.
 */
export const wsOperationStartRequestSchema = z
    .object({
        connectionId: slugSchema,
        workspaceId: slugSchema,
        operationId: z.uuid(),
        block: graphqlBlockSchema,
        /** The collection item it was loaded from, so the timeline can name it; null if typed. */
        origin: entityNameSchema.nullable(),
        /** The folders of that item resolve its variables; null for an operation nobody saved. */
        itemPath: collectionPathSchema.nullable(),
    })
    .strict();

export type WsOperationStartRequest = z.infer<typeof wsOperationStartRequestSchema>;
