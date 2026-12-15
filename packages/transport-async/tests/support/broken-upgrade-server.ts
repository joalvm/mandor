import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { EventEmitter } from 'node:events';
import type { AddressInfo, Socket as Line } from 'node:net';
import { Server } from 'socket.io';

export type BrokenUpgradeServer = {
    url: string;
    /** Until it is called, a websocket that is dialled waits for its answer. */
    letMove: () => void;
    /** How many websockets it broke before they carried a session. */
    broken: () => number;
    close: () => Promise<void>;
};

type BrokenUpgradeOptions = {
    /** When the websocket breaks: as it is dialled, or once the server accepted to move to it. */
    breaks: 'accepted' | 'dialled';
    /** Whether the server lets the client in; one that does not never answers its join. */
    joins: boolean;
};

/**
 * A Socket.IO server that answers by polling and breaks every websocket a client tries to move
 * to. It speaks to both versions of the client, and echoes every named event.
 */
export async function startBrokenUpgradeServer({
    breaks,
    joins,
}: BrokenUpgradeOptions): Promise<BrokenUpgradeServer> {
    const http = createServer();
    const server = new Server(http, { allowEIO3: true });
    const held: (() => void)[] = [];
    let line: Line | undefined;
    let moving = false;
    let broken = 0;

    function breakLine(): void {
        // What was written still arrives: the client reads that it may move, then the end.
        line?.end();
        broken += 1;
    }

    server.engine.use((request: IncomingMessage, _: ServerResponse, next: () => void) => {
        if (request.headers.upgrade === undefined) {
            next();

            return;
        }

        line = request.socket;

        const answer = breaks === 'dialled' ? breakLine : next;

        if (moving) {
            answer();

            return;
        }

        held.push(answer);
    });
    server.engine.on('connection', (session: EventEmitter) => {
        session.on('upgrading', breakLine);
    });
    server.use((_socket, next) => {
        if (joins) {
            next();
        }
    });
    server.on('connection', (socket) => {
        socket.onAny((event: string, ...args: unknown[]) => {
            socket.emit(event, ...args);
        });
    });

    await new Promise<void>((resolve) => {
        http.listen(0, '127.0.0.1', resolve);
    });

    return {
        url: `http://127.0.0.1:${String((http.address() as AddressInfo).port)}`,
        letMove: () => {
            moving = true;

            for (const answer of held.splice(0)) {
                answer();
            }
        },
        broken: () => broken,
        close: async () => {
            await server.close();
        },
    };
}
