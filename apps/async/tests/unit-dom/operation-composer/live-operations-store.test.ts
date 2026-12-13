import { beforeEach, describe, expect, it } from 'vitest';

import {
    liveOperationsStore,
    NO_LIVE_OPERATIONS,
} from '../../../src/renderer/operation-composer/live-operations-store.js';

const TICK = { name: 'Tick', operationId: 'op-1', startedAt: 1 };
const TOCK = { name: null, operationId: 'op-2', startedAt: 2 };

beforeEach(() => {
    liveOperationsStore.getState().reset();
});

describe('the live operations store', () => {
    it('lists the operations of a connection in the order they started', () => {
        liveOperationsStore.getState().begin('alpha', TICK);
        liveOperationsStore.getState().begin('alpha', TOCK);
        liveOperationsStore.getState().begin('beta', TICK);

        expect(liveOperationsStore.getState().byConnection['alpha']).toEqual([TICK, TOCK]);
        expect(liveOperationsStore.getState().byConnection['beta']).toEqual([TICK]);
    });

    it('drops one operation and leaves the rest of its connection', () => {
        liveOperationsStore.getState().begin('alpha', TICK);
        liveOperationsStore.getState().begin('alpha', TOCK);
        liveOperationsStore.getState().end('alpha', 'op-1');

        expect(liveOperationsStore.getState().byConnection['alpha']).toEqual([TOCK]);
    });

    it('forgets a connection whole, and answers an end for one it never heard of', () => {
        liveOperationsStore.getState().begin('alpha', TICK);
        liveOperationsStore.getState().clear('alpha');
        liveOperationsStore.getState().end('gamma', 'op-1');

        expect(liveOperationsStore.getState().byConnection['alpha']).toBeUndefined();
        expect(liveOperationsStore.getState().byConnection['gamma']).toEqual([]);
        expect(NO_LIVE_OPERATIONS).toEqual([]);
    });
});
