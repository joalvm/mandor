import { graphqlBlockSchema } from '@mandor/schema';
import { z } from 'zod';

import type { ComposedOperation } from './operation-composer-store.js';

/** What a draft of an operation looks like on the session: the composer's own operation. */
const operationDraftSchema = z.object({
    dirty: z.boolean(),
    graphql: graphqlBlockSchema,
    name: z.string(),
    resource: z.string(),
}) satisfies z.ZodType<ComposedOperation>;

/**
 * The operation a connection's draft carries, or nothing when it carries none or one that is no
 * operation: a file somebody edited by hand loses only the key that fails.
 */
export function operationDraftOf(draft: unknown): ComposedOperation | null {
    if (typeof draft !== 'object' || draft === null || !('operation' in draft)) {
        return null;
    }

    const parsed = operationDraftSchema.safeParse(draft.operation);

    return parsed.success ? parsed.data : null;
}
