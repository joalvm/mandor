import { byName, type SavedGraphqlSchema } from '@mandor/schema';

import type { SavedGraphqlSchemaArea } from '../saved-graphql-schema/saved-graphql-schema-area.js';
import { failure } from '../result/failure.js';
import type { Empty, Result } from '../result/result.js';
import { success } from '../result/success.js';

/**
 * The schemas area a test gets when it says nothing about it: the schemas live in memory and each
 * call keeps the rules main keeps, so a window reads back what it wrote. No dialog opens in a
 * test, so an import answers that nobody chose a file.
 */
export function defaultSavedGraphqlSchemas(
    seed: readonly SavedGraphqlSchema[] = [],
): SavedGraphqlSchemaArea {
    const schemas = new Map(seed.map((schema) => [schema.id, schema]));

    function missing(id: string): Result<never> {
        return failure('graphql-schema-missing', `There is no saved GraphQL schema ${id}`);
    }

    function edited(
        id: string,
        edit: (schema: SavedGraphqlSchema) => void,
    ): Promise<Result<Empty>> {
        const schema = schemas.get(id);

        if (schema === undefined) {
            return Promise.resolve(missing(id));
        }

        edit(schema);

        return Promise.resolve(success({}));
    }

    return {
        list: () =>
            Promise.resolve(
                success(
                    [...schemas.values()].map(({ id, name }) => ({ id, name })).toSorted(byName),
                ),
            ),
        read: ({ id }) => {
            const schema = schemas.get(id);

            return Promise.resolve(schema === undefined ? missing(id) : success(schema));
        },
        import: () => Promise.resolve(success(null)),
        rename: ({ id, name }) => edited(id, (schema) => schemas.set(id, { ...schema, name })),
        delete: ({ id }) => edited(id, () => schemas.delete(id)),
    };
}
