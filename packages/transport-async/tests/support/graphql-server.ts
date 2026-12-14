import {
    execute,
    GraphQLInt,
    GraphQLObjectType,
    GraphQLSchema,
    GraphQLString,
    subscribe,
} from 'graphql';
import { useServer } from 'graphql-ws/use/ws';
import { WebSocketServer } from 'ws';

import { socketTally } from './socket-tally.js';

/** Three counts, each on a tick of its own: a subscription answers when the server has something to say. */
async function* counts(): AsyncGenerator<{ count: number }> {
    for (const count of [1, 2, 3]) {
        await Promise.resolve();
        yield { count };
    }
}

export type GraphqlServer = {
    /** ws:// URL on an ephemeral loopback port. */
    readonly url: string;
    /** The greeting params each client sent, in order. */
    params(): unknown[];
    /** The subprotocol each client ended up speaking, in the order they dialed. */
    protocols(): string[];
    /** The subscriptions the server ended because the client stopped them. */
    stopped(): number;
    /** The long subscriptions the server started, a reconnection that asks again included. */
    started(): number;
    /** The sockets nobody has ended yet, the most there were at once, and how many were accepted. */
    live(): number;
    peakLive(): number;
    accepted(): number;
    /** The id of every operation a client asked for, in the order the server received them. */
    operations(): string[];
    /** Closes every client with the code and the reason, the way a server that refuses one does. */
    closeClients(code: number, reason: string): void;
    close(): Promise<void>;
};

/** A subscription that says one thing and then waits for ever, until its client stops it. */
function waiting(onStop: () => void): AsyncIterableIterator<{ ticks: number }> {
    let said = false;
    const iterator: AsyncIterableIterator<{ ticks: number }> = {
        [Symbol.asyncIterator]: () => iterator,
        next: () => {
            if (said) {
                return new Promise<never>(() => undefined);
            }

            said = true;

            return Promise.resolve({ done: false, value: { ticks: 1 } });
        },
        return: () => {
            onStop();

            return Promise.resolve({ done: true, value: undefined });
        },
    };

    return iterator;
}

export type GraphqlServerOptions = {
    /**
     * Whether the server takes a client by the params its greeting carries. One that does not is
     * closed with 4403, the way graphql-ws refuses a client. Every client is taken by default.
     */
    accepts?: (params: unknown) => boolean;
};

/**
 * A real graphql-ws server over `ws`, the library the modern protocol comes from: what the
 * client under test talks to is what a person's server runs. Loopback only, ephemeral port.
 */
export async function startGraphqlServer(
    options: GraphqlServerOptions = {},
): Promise<GraphqlServer> {
    const accepts = options.accepts ?? (() => true);
    const sockets = new WebSocketServer({ host: '127.0.0.1', port: 0 });
    const params: unknown[] = [];
    const protocols: string[] = [];
    const operations: string[] = [];
    const tally = socketTally();
    let stops = 0;
    let starts = 0;
    const schema = new GraphQLSchema({
        query: new GraphQLObjectType({
            name: 'Query',
            fields: {
                hello: { type: GraphQLString, resolve: () => 'world' },
                boom: {
                    type: GraphQLString,
                    resolve: () => {
                        throw new Error('it broke');
                    },
                },
            },
        }),
        subscription: new GraphQLObjectType({
            name: 'Subscription',
            fields: {
                count: {
                    type: GraphQLInt,
                    subscribe: counts,
                },
                ticks: {
                    type: GraphQLInt,
                    subscribe: () => {
                        starts += 1;

                        return waiting(() => {
                            stops += 1;
                        });
                    },
                },
            },
        }),
    });

    sockets.on('connection', (socket) => {
        protocols.push(socket.protocol);
        tally.enter(socket);
        socket.on('close', () => {
            tally.leave(socket);
        });
    });

    const served = useServer(
        {
            schema,
            execute,
            subscribe,
            onSubscribe: (_context, id) => {
                operations.push(id);
            },
            onConnect: (context) => {
                params.push(context.connectionParams);

                return accepts(context.connectionParams);
            },
        },
        sockets,
    );

    await new Promise<void>((resolve) => {
        sockets.on('listening', resolve);
    });

    const address = sockets.address();

    if (address === null || typeof address === 'string') {
        throw new Error('the test server listens on a port');
    }

    return {
        url: `ws://127.0.0.1:${String(address.port)}`,
        params: () => params,
        protocols: () => protocols,
        stopped: () => stops,
        started: () => starts,
        live: tally.live,
        peakLive: tally.peakLive,
        accepted: tally.accepted,
        operations: () => operations,
        closeClients: (code, reason) => {
            for (const client of sockets.clients) {
                tally.leave(client);
                client.close(code, reason);
            }
        },
        close: async () => {
            await served.dispose();

            for (const client of sockets.clients) {
                client.terminate();
            }

            await new Promise<void>((resolve) => {
                sockets.close(() => {
                    resolve();
                });
            });
        },
    };
}
