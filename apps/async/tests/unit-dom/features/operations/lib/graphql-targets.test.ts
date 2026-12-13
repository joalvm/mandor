import { afterEach, describe, expect, it } from 'vitest';

import { graphqlTargets } from '../../../../../src/renderer/features/operations/lib/graphql-targets.js';
import type {
    OutboundPort,
    OutboundTarget,
} from '../../../../../src/renderer/outbound/outbound-port.js';
import { registerOutboundPort } from '../../../../../src/renderer/outbound/outbound-registry.js';

function target(id: string, transport: OutboundTarget['transport']): OutboundTarget {
    return { environmentId: null, id, live: true, name: id, transport };
}

function portOf(targets: OutboundTarget[]): OutboundPort {
    return {
        createTarget: () => Promise.resolve(null),
        send: () => Promise.resolve(),
        startOperation: () => Promise.resolve(true),
        subscribe: () => () => undefined,
        targets: () => targets,
    };
}

let release: () => void = () => undefined;

afterEach(() => {
    release();
    release = () => undefined;
});

describe('the connections an operation can leave through', () => {
    it('are the ones that talk GraphQL and no other', () => {
        release = registerOutboundPort(
            portOf([target('ws', 'websocket'), target('gql', 'graphql'), target('io', 'socketio')]),
        );

        expect(graphqlTargets().map(({ id }) => id)).toEqual(['gql']);
    });

    it('are none while no feature put a port in the window', () => {
        expect(graphqlTargets()).toEqual([]);
    });
});
