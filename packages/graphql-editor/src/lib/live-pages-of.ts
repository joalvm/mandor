import { typeDocsOf } from '@mandor/graphql';
import type { GraphQLSchema } from 'graphql';

/** One page of the documentation: a type, or one field of it. */
export type DocsPage = { type: string; field?: string | undefined };

function lives(schema: GraphQLSchema, page: DocsPage): boolean {
    const docs = typeDocsOf(schema, page.type);

    if (docs === undefined) {
        return false;
    }

    return page.field === undefined || docs.fields.some(({ name }) => name === page.field);
}

/**
 * The pages read that the schema still holds: a schema fetched again without a type ends the way
 * before it, as GraphiQL does, instead of naming a page nobody can read.
 */
export function livePagesOf(
    schema: GraphQLSchema,
    pages: readonly DocsPage[],
): readonly DocsPage[] {
    const gone = pages.findIndex((page) => !lives(schema, page));

    return gone === -1 ? pages : pages.slice(0, gone);
}
