import { useSavedGraphqlSchema, type GraphqlSchemaAsk } from '@mandor/graphql-editor';
import type { SendableOf } from '@mandor/schema';

import { requestPartsOf } from '../lib/request-parts.js';
import { useGraphqlSchema } from './useGraphqlSchema.js';

/**
 * The schema a GraphQL request reads: the one of the workspace it chose, or else what its server
 * answers. Only one of the two is read; the other stays quiet.
 */
export function useGraphqlItemSchema(
    resource: string,
    request: SendableOf<'graphql'>,
): GraphqlSchemaAsk {
    const chosen = request.schema;
    const introspected = useGraphqlSchema(resource, request, chosen === undefined);
    const saved = useSavedGraphqlSchema(requestPartsOf(resource)?.workspaceId, chosen);

    return chosen === undefined ? introspected : saved;
}
