import { originSchema, type Origin } from '@mandor/schema';
import { z } from 'zod';

/**
 * An origin as this machine knows it: the domain record plus the directory it lives in. The
 * root is of this machine alone: it never crosses to a window, nor into a repo.
 */
export type StoredOrigin = Origin & {
    root: string;
};

const storedOriginSchema = originSchema.extend({
    root: z.string().min(1),
});

export const storedOriginListSchema = z.array(storedOriginSchema);

/** The domain record alone, without the directory it lives in: what a window may see. */
export function toOrigin({ id, name, kind, url }: StoredOrigin): Origin {
    return url === undefined ? { id, name, kind } : { id, name, kind, url };
}
