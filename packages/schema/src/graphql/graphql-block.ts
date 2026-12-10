import { z } from 'zod';

/**
 * A GraphQL operation as a person writes it: the query, the variables as JSON text and the
 * operation the request runs when the query holds several. The body of a request, the GraphQL
 * request and an operation over a socket are all this block, so one editor serves them.
 */
export type GraphqlBlock = {
    query: string;
    variables: string;
    operationName?: string | undefined;
};

/** `query` and `variables` default to empty: an operation nobody wrote yet is still a block. */
export const graphqlBlockSchema = z.object({
    query: z.string().default(''),
    variables: z.string().default(''),
    operationName: z.string().optional(),
}) satisfies z.ZodType<GraphqlBlock>;
