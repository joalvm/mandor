import { z } from 'zod';

import { variableSchema } from './variable-schema.js';

/**
 * A variable whose file goes to git: a workspace's, a collection's or a folder's. Nothing here
 * can be secret — a secret is the per-machine value of a shared name, and it lives in an
 * environment. The check refuses one marked secret, and `const` tells a validator of the
 * published JSON Schema the same rule, which ignores the check.
 */
export const plainVariableSchema = variableSchema.extend({
    secret: z
        .boolean()
        .refine((secret) => !secret, {
            error: 'A secret variable lives only in an environment, which keeps its value out of the file',
        })
        .meta({ const: false }),
});

export type PlainVariable = z.infer<typeof plainVariableSchema>;
