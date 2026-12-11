import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SECRET } from './support/script-sockets.js';
import { startGraphqlSockets, type GraphqlSockets } from './support/graphql-sockets.js';

let sockets: GraphqlSockets;

beforeEach(async () => {
    sockets = await startGraphqlSockets();
});

afterEach(async () => {
    await sockets.close();
    await sockets.stop();
});

function answered(text: string): void {
    expect(
        sockets.frames().some((frame) => frame.direction === 'in' && frame.data.includes(text)),
    ).toBe(true);
}

describe('opening a GraphQL connection', () => {
    it('greets the server with the parameters, the secret in them resolved here', async () => {
        await sockets.openAndWait({ connectionParams: '{ "auth": "Bearer {{token}}" }' });

        expect(sockets.server.params()).toEqual([{ auth: `Bearer ${SECRET}` }]);
    });

    it('never tells the window the value of a secret in the parameters', async () => {
        await sockets.openAndWait({ connectionParams: '{ "auth": "{{token}}" }' });
        await sockets.start('{ hello }');
        await vi.waitFor(() => {
            answered('world');
        });

        expect(JSON.stringify(sockets.window.sent)).not.toContain(SECRET);
    });

    it('refuses to open when the parameters are not an object, and names why', async () => {
        const opened = await sockets.openGraphql({ connectionParams: '[1, 2]' });

        expect(opened).toMatchObject({
            ok: false,
            error: { code: 'graphql-connection-params-invalid' },
        });
        expect(sockets.server.params()).toEqual([]);
    });

    it('opens with no parameters at all', async () => {
        await sockets.openAndWait();

        expect(sockets.server.params()).toEqual([undefined]);
    });
});
