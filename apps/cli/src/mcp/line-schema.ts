import { requestLineSchema } from '@mandor/schema';
import { z } from 'zod';

/**
 * A line of query, headers, path params or fields, as an agent sends it. The app adds what the
 * line does not say; a list sent is the whole list, in the order the lines go. It takes all a line
 * says of itself, because an agent hands back the list it read, and what went missing here would
 * go missing in the file.
 */
export const LINES = z
    .array(
        requestLineSchema.extend({
            enabled: z.boolean().default(true).describe('false keeps the line without sending it.'),
        }),
    )
    .exactOptional();
