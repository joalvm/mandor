import { frameOf } from './graphql-frame.js';
import { startScriptedServer, type ScriptedServer } from './graphql-scripted-server.js';

/** What tells the two protocols apart on the wire: the frames that open, answer and stop an operation. */
export type Dialect = { name: string; protocol: string; start: string; next: string; stop: string };

export const DIALECTS: readonly Dialect[] = [
    {
        name: 'graphql-transport-ws',
        protocol: 'graphql-transport-ws',
        start: 'subscribe',
        next: 'next',
        stop: 'complete',
    },
    {
        name: 'the old graphql-ws',
        protocol: 'graphql-ws',
        start: 'start',
        next: 'data',
        stop: 'stop',
    },
];

/** Whether the server answers what it is asked, or only listens: an answer that never comes is the case. */
export type Answering = 'silent' | 'next';

/** A server that acknowledges the greeting and, when it answers, says one `next` and never `complete`. */
export function startDialectServer(
    dialect: Dialect,
    answering: Answering,
): Promise<ScriptedServer> {
    return startScriptedServer(dialect.protocol, (socket) => {
        socket.on('message', (data: Buffer) => {
            const { type, id } = frameOf(data.toString('utf8'));

            if (type === 'connection_init') {
                socket.send('{"type":"connection_ack"}');
            }

            if (type === dialect.start && answering === 'next') {
                socket.send(
                    JSON.stringify({ type: dialect.next, id, payload: { data: { ok: true } } }),
                );
            }
        });
    });
}

/** How many times the server was asked to run the operation, whichever socket asked. */
export function startsOf(served: ScriptedServer, dialect: Dialect, id: string): number {
    return served.received().filter((text) => {
        const frame = frameOf(text);

        return frame.type === dialect.start && frame.id === id;
    }).length;
}
