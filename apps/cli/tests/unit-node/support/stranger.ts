import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

/** A server no item names: whatever reaches it, something moved the request there. */
export type Stranger = {
    origin: string;
    /** The url and the headers of each request it took, in order. */
    taken: { url: string; headers: IncomingMessage['headers'] }[];
    stop: () => Promise<void>;
};

export async function startStranger(): Promise<Stranger> {
    const taken: Stranger['taken'] = [];
    const server = createServer((request, response) => {
        taken.push({ url: request.url ?? '', headers: request.headers });
        response.end('taken');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    return {
        origin: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
        taken,
        stop: async () => {
            server.closeAllConnections();
            await new Promise((resolve) => server.close(resolve));
        },
    };
}
