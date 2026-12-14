import type { Connection } from '@mandor/schema';

import type { ConnectionsSlice } from '../connections.slice.js';

/**
 * The connections that open again by themselves when the network returns: the ones main said ran
 * out of tries, still in the list, whose person did not turn reconnecting off. A connection that
 * never lost its mark by being touched is still the one the person left to the app.
 */
export function revivableConnections(
    state: Pick<ConnectionsSlice, 'connections' | 'revivable'>,
): Connection[] {
    return state.connections.filter(
        (connection) =>
            state.revivable[connection.id] === true && connection.retry?.enabled !== false,
    );
}
