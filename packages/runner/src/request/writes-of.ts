import { runOperationKind, type OperationKind } from '@mandor/graphql';
import type { HttpSend } from '@mandor/schema';

/** The methods that only read what the server keeps: any other may change it. */
const READING_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS', 'QUERY']);

/**
 * What the operation a GraphQL request runs does to what the server keeps. A subscription never
 * leaves over HTTP: its payload is refused before anything is sent.
 */
const WRITES_OF_OPERATION: Record<OperationKind, boolean> = {
    query: false,
    mutation: true,
    subscription: false,
};

/**
 * A document that cannot be read says nothing of what the server makes of it, so it takes the
 * safe side: it writes.
 */
function operationWrites(query: string, chosen: string | undefined): boolean {
    const kind = runOperationKind(query, chosen);

    return kind === null || WRITES_OF_OPERATION[kind];
}

/**
 * Whether the request, as it leaves, may change what the server keeps: it is the reason a send cut
 * short may still have been applied. A read by method does not; a GraphQL request goes by its
 * operation, since a query travels by POST and still writes nothing.
 */
export function writesOf(request: HttpSend): boolean {
    if (READING_METHODS.has(request.method.toUpperCase())) {
        return false;
    }

    const { body } = request;

    if (body.type === 'graphql') {
        return operationWrites(body.query, body.operationName);
    }

    return true;
}
