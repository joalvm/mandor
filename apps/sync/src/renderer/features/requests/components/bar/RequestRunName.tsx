import type { GraphqlBlock } from '@mandor/schema';
import { lazy, Suspense } from 'react';

/**
 * The GraphQL library weighs as much as the rest of a request together: the name of the
 * operation that runs loads the first time a GraphQL request is drawn, not with the window.
 */
const GraphqlRunNameLoaded = lazy(async () => ({
    default: (await import('@mandor/graphql-editor')).GraphqlRunName,
}));

type RequestRunNameProps = {
    /** What the request sends when it is GraphQL; nothing when it is not. */
    operation: GraphqlBlock | undefined;
    /** The request the name is of: another one is read at once. */
    owner: string;
};

/** Which operation the send runs, drawn once it has loaded; nothing for a request of HTTP. */
export function RequestRunName({ operation, owner }: RequestRunNameProps) {
    if (operation === undefined) {
        return null;
    }

    return (
        <Suspense fallback={null}>
            <GraphqlRunNameLoaded
                operationName={operation.operationName}
                owner={owner}
                query={operation.query}
            />
        </Suspense>
    );
}
