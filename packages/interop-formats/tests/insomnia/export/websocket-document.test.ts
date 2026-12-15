import { describe, expect, it } from 'vitest';

import { insomniaIdOf } from '../../../src/insomnia/export/insomnia-id.js';
import { websocketDocumentOf } from '../../../src/insomnia/export/websocket-document.js';
import { LOBBY } from '../support/sample-workspace.js';

describe('websocketDocumentOf', () => {
    it('writes the address, the name and an id drawn from the connection', () => {
        const document = websocketDocumentOf(LOBBY, undefined);

        expect(document).toMatchObject({
            url: 'wss://{{ _.host }}/lobby',
            name: 'Lobby',
            meta: { id: insomniaIdOf('ws-req', 'lobby'), description: 'The public room' },
        });
        expect(insomniaIdOf('ws-req', 'lobby')).toMatch(/^ws-req_[0-9a-f]{32}$/);
    });

    it('writes the headers in their order, the switched off ones marked, and the subprotocols last', () => {
        const document = websocketDocumentOf(LOBBY, undefined);

        expect(document['headers']).toEqual([
            { name: 'x-room', value: '7' },
            { name: 'x-off', value: '1', disabled: true },
            { name: 'Sec-WebSocket-Protocol', value: 'chat, superchat' },
        ]);
        expect(document['parameters']).toEqual([{ name: 'room', value: '1' }]);
    });

    it('writes what each header and each parameter says of itself', () => {
        const document = websocketDocumentOf(
            {
                ...LOBBY,
                headers: [{ key: 'x-room', value: '7', enabled: true, description: 'La sala' }],
                params: [{ key: 'room', value: '1', enabled: true, description: 'Cuál' }],
            },
            undefined,
        );

        expect(document['headers']).toEqual([
            { name: 'x-room', value: '7', description: 'La sala' },
            { name: 'Sec-WebSocket-Protocol', value: 'chat, superchat' },
        ]);
        expect(document['parameters']).toEqual([{ name: 'room', value: '1', description: 'Cuál' }]);
    });

    it('speaks its own auth, and the one of the workspace when it has none', () => {
        const own = websocketDocumentOf(LOBBY, { type: 'basic', username: 'ana', password: '' });
        const bare = { ...LOBBY };

        delete bare.auth;

        expect(own['authentication']).toEqual({ type: 'bearer', token: '{{ _.token }}' });
        expect(
            websocketDocumentOf(bare, { type: 'bearer', token: '{{w}}' })['authentication'],
        ).toEqual({ type: 'bearer', token: '{{ _.w }}' });
        expect(websocketDocumentOf(bare, undefined)).not.toHaveProperty('authentication');
    });

    it('writes no table and no description a connection does not have', () => {
        const document = websocketDocumentOf(
            {
                ...LOBBY,
                headers: [],
                params: undefined,
                websocket: undefined,
                auth: undefined,
                description: undefined,
            },
            undefined,
        );

        expect(document).toEqual({
            url: 'wss://{{ _.host }}/lobby',
            name: 'Lobby',
            meta: { id: insomniaIdOf('ws-req', 'lobby') },
        });
    });
});
