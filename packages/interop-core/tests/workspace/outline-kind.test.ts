import { describe, expect, it } from 'vitest';

import {
    connectionKindOf,
    itemKindOf,
    unwrittenReasonOf,
} from '../../src/workspace/outline-kind.js';

describe('connectionKindOf', () => {
    it('tells Socket.IO from the connections that speak plain WebSocket', () => {
        expect(connectionKindOf('websocket')).toBe('connection');
        expect(connectionKindOf('socketio')).toBe('socketio');
    });

    it('tells a GraphQL connection from the plain ones', () => {
        expect(connectionKindOf('graphql')).toBe('graphql');
    });
});

describe('itemKindOf', () => {
    it('knows requests, messages and operations and calls any other item other', () => {
        const item = (kind: string) => ({ kind, name: 'x', tags: [], body: {} });

        expect(
            [item('request'), item('message'), item('operation'), item('raro')].map(itemKindOf),
        ).toEqual(['request', 'message', 'operation', 'other']);
    });
});

describe('unwrittenReasonOf', () => {
    it('gives the reason the format has for the kind', () => {
        expect(unwrittenReasonOf('request', { request: 'messagesNotHttp' })).toBe(
            'messagesNotHttp',
        );
    });

    it('lets Socket.IO fall back to the reason of connections when the format names none for it', () => {
        expect(unwrittenReasonOf('socketio', { connection: 'noConnections' })).toBe(
            'noConnections',
        );
        expect(
            unwrittenReasonOf('socketio', { socketio: 'noSocketio', connection: 'noConnections' }),
        ).toBe('noSocketio');
    });

    it('lets a GraphQL connection and an operation fall back to what the format says of their kin', () => {
        expect(unwrittenReasonOf('graphql', { connection: 'noConnections' })).toBe('noConnections');
        expect(unwrittenReasonOf('operation', { message: 'messagesNotHttp' })).toBe(
            'messagesNotHttp',
        );
        expect(
            unwrittenReasonOf('graphql', {
                graphql: 'noGraphqlSockets',
                connection: 'noConnections',
            }),
        ).toBe('noGraphqlSockets');
        expect(
            unwrittenReasonOf('operation', {
                operation: 'noGraphqlOperations',
                message: 'messagesNotHttp',
            }),
        ).toBe('noGraphqlOperations');
    });

    it('has no reason for a kind the format writes', () => {
        expect(unwrittenReasonOf('request', {})).toBeUndefined();
        expect(unwrittenReasonOf('socketio', {})).toBeUndefined();
    });
});
