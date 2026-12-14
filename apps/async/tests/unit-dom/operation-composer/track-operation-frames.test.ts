import type { ActivityRecord } from '@mandor/ipc';
import { beforeEach, describe, expect, it } from 'vitest';

import { liveOperationsStore } from '../../../src/renderer/operation-composer/live-operations-store.js';
import { trackOperationFrames } from '../../../src/renderer/operation-composer/track-operation-frames.js';

function frame(
    message: 'next' | 'complete' | 'error' | 'start' | 'ping' | 'lost',
    operationId: string | undefined,
    direction: 'in' | 'out' = 'in',
): ActivityRecord {
    return {
        at: 1,
        data: '{}',
        direction,
        graphql: operationId === undefined ? { message } : { message, operationId },
    };
}

beforeEach(() => {
    liveOperationsStore.getState().reset();
    liveOperationsStore
        .getState()
        .begin('alpha', { name: 'Tick', operationId: 'op-1', startedAt: 1 });
    liveOperationsStore
        .getState()
        .begin('alpha', { name: null, operationId: 'op-2', startedAt: 2 });
});

describe('tracking the frames of the operations of a connection', () => {
    it('names an incoming frame after the operation it answers', () => {
        expect(trackOperationFrames('alpha', [frame('next', 'op-1')])[0]?.origin).toBe('Tick');
    });

    it('leaves the operation alive while it answers, and takes it off when it completes or fails', () => {
        trackOperationFrames('alpha', [frame('next', 'op-1')]);

        expect(liveOperationsStore.getState().byConnection['alpha']).toHaveLength(2);

        trackOperationFrames('alpha', [frame('complete', 'op-1'), frame('error', 'op-2')]);

        expect(liveOperationsStore.getState().byConnection['alpha']).toEqual([]);
    });

    /** The frame of a lost operation is written by the app, so it goes out: it ends the operation all the same. */
    it('takes off the list an operation the socket lost, and names the frame after it', () => {
        const tracked = trackOperationFrames('alpha', [frame('lost', 'op-1', 'out')]);

        expect(tracked[0]?.origin).toBe('Tick');
        expect(
            liveOperationsStore.getState().byConnection['alpha']?.map((each) => each.operationId),
        ).toEqual(['op-2']);
    });

    it('still names the frame that ends the operation', () => {
        expect(trackOperationFrames('alpha', [frame('complete', 'op-1')])[0]?.origin).toBe('Tick');
    });

    it('passes by what it cannot name: the socket frames, the outgoing ones, the unknown ids', () => {
        const records = [
            frame('ping', undefined),
            frame('start', 'op-1', 'out'),
            frame('next', 'op-2'),
            frame('next', 'op-9'),
        ];

        expect(trackOperationFrames('alpha', records)).toEqual(records);
    });

    it('keeps the name a frame already carries', () => {
        const named = { ...frame('next', 'op-1'), origin: 'Other' };

        expect(trackOperationFrames('alpha', [named])[0]?.origin).toBe('Other');
    });
});
