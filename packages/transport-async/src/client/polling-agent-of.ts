import type { Agent as HttpAgent, IncomingMessage } from 'node:http';

import { baseAgentOf, preparedAgentOf } from './prepared-agent-of.js';

/**
 * The most one poll may answer. The library underneath keeps the whole answer and copies it on
 * every piece that arrives, so main pays for it twice: in memory, and in time that grows with
 * the square of its size. A real server answers a poll with a few packets.
 */
export const MAX_POLL_RESPONSE_BYTES = 16 * 1024 * 1024;

/**
 * The agent every poll goes out by: the one given (a proxy), or a fresh one per socket, as when
 * none is given. An answer that passes `MAX_POLL_RESPONSE_BYTES` is cut, and the poll fails as
 * a dropped connection does. A websocket keeps its own limit and never goes through here.
 */
export function pollingAgentOf(secure: boolean, agent: HttpAgent | undefined): HttpAgent {
    return preparedAgentOf(baseAgentOf(secure, agent), (request) => {
        request.once('response', limitAnswer);
    });
}

function limitAnswer(response: IncomingMessage): void {
    let received = 0;

    response.on('data', (chunk: Buffer) => {
        received += chunk.length;

        if (received > MAX_POLL_RESPONSE_BYTES) {
            response.destroy(
                new Error(`a poll answered past ${String(MAX_POLL_RESPONSE_BYTES)} bytes`),
            );
        }
    });
}
