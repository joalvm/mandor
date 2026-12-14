import type { Connection } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { revivableConnections } from '../../../../src/renderer/features/connections/lib/revivable-connections.js';

function connection(id: string, retry?: Connection['retry']): Connection {
    return {
        id,
        name: id,
        transport: 'websocket',
        url: `wss://example.test/${id}`,
        headers: [],
        environmentId: null,
        ...(retry === undefined ? {} : { retry }),
    };
}

function idsOf(connections: readonly Connection[]): string[] {
    return connections.map((each) => each.id);
}

describe('the connections that open again when the network returns', () => {
    it('are the marked ones, in the order of the list', () => {
        const state = {
            connections: [connection('alpha'), connection('beta'), connection('gamma')],
            revivable: { gamma: true, alpha: true } as const,
        };

        expect(idsOf(revivableConnections(state))).toEqual(['alpha', 'gamma']);
    });

    it('are none when nothing was marked', () => {
        const state = { connections: [connection('alpha')], revivable: {} };

        expect(revivableConnections(state)).toEqual([]);
    });

    it('leave out a mark whose connection no longer exists', () => {
        const state = { connections: [connection('alpha')], revivable: { ghost: true } as const };

        expect(revivableConnections(state)).toEqual([]);
    });

    it('leave out a connection whose person turned reconnecting off', () => {
        const state = {
            connections: [connection('alpha', { enabled: false }), connection('beta')],
            revivable: { alpha: true, beta: true } as const,
        };

        expect(idsOf(revivableConnections(state))).toEqual(['beta']);
    });

    it('keep a connection whose policy names the tries and not the switch', () => {
        const state = {
            connections: [connection('alpha', { attempts: 3 })],
            revivable: { alpha: true } as const,
        };

        expect(idsOf(revivableConnections(state))).toEqual(['alpha']);
    });
});
