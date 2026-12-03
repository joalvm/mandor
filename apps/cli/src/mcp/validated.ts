import { z } from 'zod';

/**
 * What an agent sent, checked by the schema the app checks its files with. Every reason is told
 * with the field it is about, and `rule` after them when a field alone does not say what it must
 * be: the agent fixes what it sent, and nothing was written meanwhile.
 */
export function validated<T>(schema: z.ZodType<T>, input: unknown, what: string, rule = ''): T {
    const result = schema.safeParse(input);
    const after = rule === '' ? '' : `\n${rule}`;

    if (!result.success) {
        throw new Error(`The ${what} is not valid:\n${z.prettifyError(result.error)}${after}`);
    }

    return result.data;
}
