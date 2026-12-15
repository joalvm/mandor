import { describe, expect, it } from 'vitest';

import {
    connectionEnvironmentOf,
    connectionExtrasOf,
} from '../../src/connection/connection-extras.js';

describe('connectionExtrasOf', () => {
    it('reads the parts a document carries beside the address', () => {
        const extras = connectionExtrasOf({
            name: 'Pedidos',
            url: 'wss://x.test',
            headers: [
                { key: 'X-Token', value: '{{token}}', enabled: true },
                { key: 'X-Off', value: '1', enabled: false },
            ],
            params: [{ key: 'sala', value: '1', enabled: true }],
            description: 'Canal de pedidos.',
            auth: { type: 'bearer', token: '{{token}}' },
            websocket: { subprotocols: ['json', 'v2'] },
            socketio: { namespace: '/pedidos' },
            retry: { attempts: 3 },
            keepalive: { enabled: true },
        });

        expect(extras).toEqual({
            headers: [
                { key: 'X-Token', value: '{{token}}', enabled: true },
                { key: 'X-Off', value: '1', enabled: false },
            ],
            params: [{ key: 'sala', value: '1', enabled: true }],
            description: 'Canal de pedidos.',
            auth: { type: 'bearer', token: '{{token}}' },
            websocket: { subprotocols: ['json', 'v2'] },
            socketio: { namespace: '/pedidos' },
            retry: { attempts: 3 },
            keepalive: { enabled: true },
        });
    });

    it('says nothing about a part the document does not carry', () => {
        expect(connectionExtrasOf({ name: 'Pedidos', url: 'wss://x.test' })).toEqual({});
    });

    it('leaves out the part that is not valid and keeps the rest', () => {
        const extras = connectionExtrasOf({
            description: { not: 'a string' },
            headers: [{ key: 'A', value: '1', enabled: true }],
            websocket: { subprotocols: ['bad protocol'] },
        });

        expect(extras).toEqual({ headers: [{ key: 'A', value: '1', enabled: true }] });
    });

    it('reads the settings and the scripts of a connection', () => {
        const carried = {
            autoConnect: true,
            handshake: { timeoutMs: 5000 },
            scripts: { onConnect: { source: 'mandor.log("hola")' } },
        };

        expect(connectionExtrasOf({ name: 'Pedidos', ...carried })).toEqual(carried);
    });
});

describe('connectionEnvironmentOf', () => {
    it('reads the environment a document names, or none', () => {
        expect(connectionEnvironmentOf({ environmentId: 'staging' })).toEqual({
            environmentId: 'staging',
        });
        expect(connectionEnvironmentOf({ environmentId: null })).toEqual({ environmentId: null });
    });

    it('leaves out an environment that does not read', () => {
        expect(connectionEnvironmentOf({})).toEqual({});
        expect(connectionEnvironmentOf({ environmentId: 'Not A Slug!' })).toEqual({});
    });
});
