import type { ConnectionTransport } from '@mandor/schema';

/**
 * Which transports take an operation instead of a raw frame. A table the transports are looked
 * up in, so a transport that learns operations later is one row here and nowhere else.
 */
const COMPOSES_OPERATIONS: Readonly<Record<ConnectionTransport, boolean>> = {
    graphql: true,
    socketio: false,
    websocket: false,
};

/** Whether the composer of a connection of this transport composes operations. */
export function composesOperations(transport: ConnectionTransport): boolean {
    return COMPOSES_OPERATIONS[transport];
}
