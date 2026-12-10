import { z } from 'zod';

import type { ItemOrigin } from '../collection/item-origin.js';
import { itemOriginSchema } from '../collection/item-origin-schema.js';
import { entityNameSchema } from '../fields/entity-name-schema.js';

/**
 * A GraphQL schema the workspace keeps: its name, and the SDL exactly as it arrived. The id names
 * its two files and never follows the name.
 */
export type SavedGraphqlSchema = {
    id: string;
    name: string;
    sdl: string;
    /** Set when an import wrote it; absent means a person did, and an import never overwrites that. */
    origin?: ItemOrigin | undefined;
};

/** What a list of schemas shows: the SDL stays on disk until someone opens one. */
export type SavedGraphqlSchemaEntry = Pick<SavedGraphqlSchema, 'id' | 'name'>;

/**
 * The `.yaml` beside the SDL: its name, and the import that wrote it. The keys this version does
 * not know are kept when the file is written, because a write edits the document in place.
 */
export const savedGraphqlSchemaFileSchema = z.object({
    name: entityNameSchema,
    origin: itemOriginSchema.optional(),
});

export type SavedGraphqlSchemaFile = z.infer<typeof savedGraphqlSchemaFileSchema>;
