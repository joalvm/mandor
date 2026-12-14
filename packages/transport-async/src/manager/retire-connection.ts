import { cancelAcks } from './ack-waiting.js';
import type { LiveConnection } from './live-connection.js';
import { forgetOperations } from './operation-book.js';
import { cancelRetry } from './reconnect-policy.js';

/**
 * Stops what a connection would still do by itself — its retry, its ack waits, its operations —
 * and answers whether it was waiting to dial again. Its socket and its last batch are left to
 * the caller.
 */
export function silenceConnection(connection: LiveConnection): boolean {
    const waited = connection.reconnectTimer !== undefined;

    connection.userClosed = true;
    cancelRetry(connection);
    cancelAcks(connection);
    forgetOperations(connection.operations);

    return waited;
}

/**
 * Silences a connection for good: no retry, no wait, no operation, no frame and no state of it
 * reaches anyone again, and what its batcher still held is dropped. A caller that wants that
 * last batch heard flushes it first.
 */
export function retireConnection(connection: LiveConnection): void {
    silenceConnection(connection);
    connection.batcher.dispose();
    connection.client.dispose();
}

/**
 * Puts a connection under its id and silences whatever answered to it before. An id already held
 * is the renderer dialling again after it lost track of the socket it had — a window that
 * reloads forgets every state — and refusing would keep that id taken for as long as main lives.
 * An id whose socket the person closed and that is still finishing its close handshake gives it
 * up too: its frames, its waits and its `closed` would read as the new socket's, under one id.
 * The old socket goes quietly, its last batch heard first. Whoever still waits on its open is
 * handed back, to settle along with the socket that replaced it.
 */
export function takeOverId(
    held: Map<string, LiveConnection>,
    closing: Map<string, LiveConnection>,
    connection: LiveConnection,
): LiveConnection['pendingOpen'] {
    const { connectionId } = connection.request;
    const previous = held.get(connectionId) ?? closing.get(connectionId);

    held.set(connectionId, connection);
    closing.delete(connectionId);

    if (previous === undefined) {
        return undefined;
    }

    previous.batcher.flush();
    retireConnection(previous);

    return previous.pendingOpen;
}
