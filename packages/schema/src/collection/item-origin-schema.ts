import { z } from 'zod';

import { ITEM_ORIGIN_KINDS, type ItemOrigin } from './item-origin.js';

export const itemOriginSchema = z.object({
    kind: z.enum(ITEM_ORIGIN_KINDS),
    // Not a slug: a source names a document, and a file name or a url is neither lowercase
    // nor free of dots. What it may not be is empty, or it identifies nothing.
    sourceId: z.string().regex(/\S/),
    fingerprint: z.string().regex(/\S/).optional(),
    key: z.string().regex(/\S/).optional(),
}) satisfies z.ZodType<ItemOrigin>;

/**
 * The origin of what a workspace file carries beside the items: an environment, a connection.
 * Only an item is found again by what its source calls it, so these keep none, and the file
 * format they appear in says none.
 */
export const unkeyedOriginSchema = itemOriginSchema.omit({ key: true });
