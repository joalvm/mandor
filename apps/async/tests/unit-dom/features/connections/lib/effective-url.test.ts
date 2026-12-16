import { parseConnection, type Connection, type Environment } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { FACTORY_CONNECTION_DEFAULTS } from '../../../../../src/renderer/features/connections/lib/connection-settings.js';
import { effectiveUrlOf } from '../../../../../src/renderer/features/connections/lib/effective-url.js';

function connectionOf(changes: Record<string, unknown>): Connection {
    return parseConnection({
        environmentId: null,
        headers: [],
        id: 'gateway',
        name: 'Gateway',
        transport: 'websocket',
        url: 'wss://gateway.example/socket',
        ...changes,
    });
}

const NO_ENVIRONMENT = undefined;

describe('effectiveUrlOf', () => {
    it('rides the enabled params after the query the url already carries', () => {
        const url = effectiveUrlOf(
            connectionOf({
                params: [
                    { key: 'room', value: '1', enabled: true },
                    { key: 'draft', value: 'x', enabled: false },
                    { key: 'team', value: 'a', enabled: true },
                ],
                url: 'wss://gateway.example/socket?live=1',
            }),
            NO_ENVIRONMENT,
        );

        expect(url).toBe('wss://gateway.example/socket?live=1&room=1&team=a');
    });

    it('shows a param as it leaves: the escape and the plus as written', () => {
        const url = effectiveUrlOf(
            connectionOf({ params: [{ key: 'q', value: 'a%20b+c d', enabled: true }] }),
            NO_ENVIRONMENT,
        );

        expect(url).toBe('wss://gateway.example/socket?q=a%20b+c%20d');
    });

    it('shows a param as typed with encoding off, on the connection or on the app', () => {
        const params = [{ key: 'q', value: 'x;y[1]&z=2', enabled: true }];
        const typed = 'wss://gateway.example/socket?q=x;y[1]&z=2';
        const handshake = { ...FACTORY_CONNECTION_DEFAULTS.handshake, encodeUrl: false };
        const off = { ...FACTORY_CONNECTION_DEFAULTS, handshake };

        expect(
            effectiveUrlOf(
                connectionOf({ handshake: { encodeUrl: false }, params }),
                NO_ENVIRONMENT,
            ),
        ).toBe(typed);
        expect(effectiveUrlOf(connectionOf({ params }), NO_ENVIRONMENT, off)).toBe(typed);
    });

    it('resolves the variables against the environment the connection owns', () => {
        const environment: Environment = {
            id: 'local',
            name: 'Local',
            variables: [
                { enabled: true, name: 'host', secret: false, value: 'gateway.example' },
                { enabled: false, name: 'host', secret: false, value: 'other.example' },
            ],
        };

        const url = effectiveUrlOf(
            connectionOf({
                params: [{ key: 'token', value: '{{missing}}', enabled: true }],
                url: 'wss://{{host}}/socket',
            }),
            environment,
        );

        expect(url).toBe('wss://gateway.example/socket?token=%7B%7Bmissing%7D%7D');
    });

    /** The settings draw this on every change: a loop in the variables must not break them. */
    it('says the url of variables that loop with the name that closes the loop on it', () => {
        const environment: Environment = {
            id: 'local',
            name: 'Local',
            variables: [
                { enabled: true, name: 'host', secret: false, value: '{{edge}}' },
                { enabled: true, name: 'edge', secret: false, value: '{{host}}' },
            ],
        };

        const url = effectiveUrlOf(connectionOf({ url: 'wss://{{host}}/socket' }), environment);

        expect(url).toBe('wss://{{host}}/socket');
    });

    it('says the url as it is when it does not parse, the placeholders on it', () => {
        const url = effectiveUrlOf(
            connectionOf({ url: 'wss://{{host}}/socket?room=1' }),
            NO_ENVIRONMENT,
        );

        expect(url).toBe('wss://{{host}}/socket?room=1');
    });
});
