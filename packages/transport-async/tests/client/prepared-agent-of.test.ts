import { createServer, get } from 'node:http';

import { afterEach, describe, expect, it } from 'vitest';

import { baseAgentOf, preparedAgentOf } from '../../src/client/prepared-agent-of.js';
import { closer, listening, type Closable } from '../support/network-servers.js';

const opened: Closable[] = [];

afterEach(async () => {
    await Promise.all(opened.splice(0).map((server) => server.close()));
});

describe('an agent that readies each request (prepared-agent-of)', () => {
    it.each([
        [false, 'http:'],
        [true, 'https:'],
    ] as const)('makes, secure %s, an agent of %s when none is given', (secure, protocol) => {
        expect(Reflect.get(baseAgentOf(secure, undefined), 'protocol')).toBe(protocol);
    });

    it('readies a request before it goes out, by the agent it was given', async () => {
        const arrived: string[] = [];
        const server = createServer((request, response) => {
            arrived.push(request.url ?? '');
            response.end();
        });

        opened.push({ close: closer(server) });

        const port = await listening(server);
        const agent = preparedAgentOf(baseAgentOf(false, undefined), (request) => {
            request.path = '/readied';
        });

        await new Promise((resolve) => {
            get({ port, agent, host: '127.0.0.1', path: '/written' }, (response) => {
                response.resume().on('end', resolve);
            });
        });

        expect(arrived).toEqual(['/readied']);
    });
});
