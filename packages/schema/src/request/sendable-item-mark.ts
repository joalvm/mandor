import type { SendableItem, SendableKind, SendableOf } from './sendable-item.js';

/** The mark a GraphQL request wears: it has no method of its own to show. */
export const GRAPHQL_MARK = 'GQL';

const MARK_OF_KIND: { [K in SendableKind]: (item: SendableOf<K>) => string } = {
    request: (item) => item.method,
    graphql: () => GRAPHQL_MARK,
};

function markOfKind<K extends SendableKind>(item: SendableOf<K>): string {
    return MARK_OF_KIND[item.kind](item);
}

/** The short word a request shows before its name: its method, or `GQL` for a GraphQL request. */
export function sendableItemMark(item: SendableItem): string {
    return markOfKind(item);
}
