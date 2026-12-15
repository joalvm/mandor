import { graphqlSchemaCacheSchema } from '@mandor/schema';
import { z } from 'zod';

/**
 * A schema kept for a server, with the key it is kept under: the server the request reaches and
 * the environment it is sent in. Two requests or connections that reach the same server share
 * the key, so the window builds and holds its schema once for all of them.
 */
export const graphqlSchemaKeptSchema = z
    .object({ key: z.string().regex(/^[0-9a-f]{64}$/), cache: graphqlSchemaCacheSchema })
    .strict();

export type GraphqlSchemaKept = z.infer<typeof graphqlSchemaKeptSchema>;
