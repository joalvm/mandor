import { readFile } from 'node:fs/promises';

import { graphqlErrorsOf } from '@mandor/graphql';
import type { HttpResponse, ResponseBody, SendableBody } from '@mandor/schema';
import { bodyFile } from '@mandor/store-fs';

/**
 * The most of a stored body that is read to look for `errors`: what a schema may weigh too.
 * `graphqlErrorsOf` parses the whole text, so past this the memory it costs is not paid.
 */
export const GRAPHQL_INSPECT_BYTES = 16 * 1_048_576;

/** What a GraphQL answer says of itself beside its status: its errors, or that nobody read it. */
type GraphqlVerdict = Pick<HttpResponse, 'graphqlErrors' | 'graphqlUninspected'>;

const STRICT_UTF8 = new TextDecoder('utf-8', { fatal: true });

function errorsIn(text: string): GraphqlVerdict {
    const errors = graphqlErrorsOf(text);

    return errors === null ? {} : { graphqlErrors: errors };
}

/** What a stored body holds, or null when its file cannot be read. */
async function storedBytes(root: string, ref: string): Promise<Buffer | null> {
    try {
        return await readFile(bodyFile(root, ref));
    } catch {
        return null;
    }
}

function textOf(bytes: Uint8Array): string | null {
    try {
        return STRICT_UTF8.decode(bytes);
    } catch {
        return null;
    }
}

/**
 * A stored body is read from its file up to `GRAPHQL_INSPECT_BYTES`, so the same answer says the
 * same whether it spilled or not. A body past that, or a file that is gone, was not checked; one
 * that is not text has no `errors` to find, as an inline body that is not text has none.
 */
async function storedVerdict(
    root: string,
    body: Extract<ResponseBody, { kind: 'stored' }>,
): Promise<GraphqlVerdict> {
    if (body.bytes > GRAPHQL_INSPECT_BYTES) {
        return { graphqlUninspected: true };
    }

    const bytes = await storedBytes(root, body.ref);

    if (bytes === null) {
        return { graphqlUninspected: true };
    }

    const text = textOf(bytes);

    return text === null ? {} : errorsIn(text);
}

/**
 * What a GraphQL server said inside its 200: it answers a failed operation with one, so the
 * status cannot tell, and the `errors` of the body can. Only a body sent as GraphQL is read, and
 * only when it is text. A body too big to read is marked so, never passed as clean; a file that
 * cannot be read does not throw, because the answer came.
 */
export async function graphqlVerdictOf(
    root: string,
    body: ResponseBody | null,
    sent: SendableBody['type'],
): Promise<GraphqlVerdict> {
    if (sent !== 'graphql' || body === null) {
        return {};
    }

    if (body.kind === 'stored') {
        return storedVerdict(root, body);
    }

    if (body.encoding !== 'utf8') {
        return {};
    }

    return errorsIn(body.text);
}
