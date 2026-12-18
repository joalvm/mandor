import type { DialNetwork, EnvironmentPlace } from '@mandor/runner';
import type { ConnectionScripts, ConnectionTransport } from '@mandor/schema';

import type { SecretsOff } from './resolve-ws-open.js';
import type { SocketManager, SocketOpenRequest } from './socket-manager.js';

/** What one live socket opened with; the send path reads it back instead of guessing. */
export type OpenedSocket = {
    environmentId: string | null;
    transport: ConnectionTransport;
    workspaceId: string;
    /** The scripts as they were when it opened: an edit counts from the next connect. */
    scripts: ConnectionScripts | undefined;
    /** Set for the life of the socket: every frame of it resolves with secrets off. */
    secretsOff: SecretsOff;
    /** The repo it opened in: its scripts read and set the values of that place. */
    place: EnvironmentPlace;
};

/** Where a socket goes once its open is resolved: the port that carries it and the slot it holds. */
type PortDeps = {
    manager: SocketManager;
    opened: Map<string, OpenedSocket>;
};

/** The socket of an open that is resolved, with what it takes to dial it. */
export type PortedOpen = {
    entry: OpenedSocket;
    request: SocketOpenRequest;
    network: DialNetwork;
    /** A script ran before the open: the socket does not retry on its own. */
    ran: boolean;
};

/** A socket whose script ran does not retry on its own: it would reuse what the script fetched. */
const NO_RECONNECT = { baseMs: 0, ceilingMs: 0, maxAttempts: 0 };

/** The proxy and the certificates beside the open, each only when the settings name one. */
function networkFieldsOf(network: DialNetwork): Pick<SocketOpenRequest, 'proxy' | 'tls'> {
    const proxy = network.proxy === undefined ? {} : { proxy: network.proxy };
    const tls = Object.keys(network.tls).length === 0 ? {} : { tls: network.tls };

    return { ...proxy, ...tls };
}

/**
 * Takes the slot of the connection and hands the socket to the port. From the moment the slot is
 * taken the port tells every state of the socket, so `run.ported` is set before the port is asked.
 */
export async function portSocket(
    deps: PortDeps,
    { entry, request, network, ran }: PortedOpen,
    run: { ported: boolean },
): Promise<void> {
    const id = request.connectionId;

    deps.opened.set(id, entry);
    run.ported = true;

    try {
        await deps.manager.open({
            ...request,
            ...(ran ? { reconnect: NO_RECONNECT } : {}),
            ...networkFieldsOf(network),
        });
    } catch (error) {
        // Another open may hold the slot by now: only this open's entry leaves with it.
        if (deps.opened.get(id) === entry) {
            deps.opened.delete(id);
        }

        throw error;
    }
}
