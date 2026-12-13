import { slugSchema } from '@mandor/schema';
import { z } from 'zod';

/** Ends one operation of a connection: the server is told and stops sending its frames. */
export const wsOperationStopRequestSchema = z
    .object({
        connectionId: slugSchema,
        operationId: z.uuid(),
    })
    .strict();

export type WsOperationStopRequest = z.infer<typeof wsOperationStopRequestSchema>;
