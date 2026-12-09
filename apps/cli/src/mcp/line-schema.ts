import { z } from 'zod';

/**
 * A line of query, headers, path params or fields, as an agent sends it. The app adds what the
 * line does not say; a list sent is the whole list, in the order the lines go.
 */
export const LINES = z
    .array(
        z.object({
            key: z.string(),
            value: z.string(),
            enabled: z.boolean().default(true).describe('false keeps the line without sending it.'),
        }),
    )
    .exactOptional();
