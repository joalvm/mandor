import type { RequestSendRequest } from '@mandor/ipc';
import type { GraphqlBlock, RequestBody, RequestItem, SendableItem } from '@mandor/schema';

/** A body as it leaves over HTTP: one of a request, or the operation of a GraphQL request. */
export type SendableBody = RequestBody | ({ type: 'graphql' } & GraphqlBlock);

/** The body of one type; an intersection for the reason `RequestBodyOf` is one. */
export type SendableBodyOf<T extends SendableBody['type']> = SendableBody & { type: T };

/** A request as it leaves over HTTP, whatever kind of item it was: nothing below asks the kind. */
export type HttpSend = Omit<RequestItem, 'body'> & { body: SendableBody };

/** A send whose request is already the one that leaves. */
export type HttpSendRequest = Omit<RequestSendRequest, 'request'> & { request: HttpSend };

type SendableKind = SendableItem['kind'];

type SendableOf<K extends SendableKind> = SendableItem & { kind: K };

/** A copy of the item without the fields named: those that say how it is kept, not what leaves. */
function without<T extends object, K extends keyof T>(item: T, keys: readonly K[]): Omit<T, K> {
    const copy = { ...item };

    for (const key of keys) {
        Reflect.deleteProperty(copy, key);
    }

    return copy;
}

/** How each kind of item leaves over HTTP. */
const HTTP_SEND_OF: { [K in SendableKind]: (item: SendableOf<K>) => HttpSend } = {
    request: (item) => without(item, ['kind']),
    graphql: (item) => ({
        ...without(item, ['kind', 'graphql', 'schema']),
        method: 'POST',
        body: { type: 'graphql', ...item.graphql },
    }),
};

function sendOfKind<K extends SendableKind>(item: SendableOf<K>): HttpSend {
    return HTTP_SEND_OF[item.kind](item);
}

/**
 * The HTTP request an item of the collection leaves as: a request of HTTP as it is, a GraphQL
 * request as a POST whose body is its operation. The schema it names stays behind: it only feeds
 * the editor.
 */
export function httpSendOf(item: SendableItem): HttpSend {
    return sendOfKind(item);
}
