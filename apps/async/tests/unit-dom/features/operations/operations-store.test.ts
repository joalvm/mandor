import { createOperationItem } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { operationsStore } from '../../../../src/renderer/features/operations/operations-store.js';

const OPERATION = createOperationItem({ name: 'tick' });

describe('the operations store when the last view of an operation is gone', () => {
    it('forgets what was loaded and what was being read, and keeps the others', () => {
        const operations = operationsStore.getState();

        operations.reset();
        operations.beginRead('o1');
        operations.finishRead('o1', OPERATION);
        operations.beginRead('o1');
        operations.setOperation('o2', OPERATION);
        operations.forget('o1');

        expect(operationsStore.getState().operations).toEqual({ o2: OPERATION });
        expect(operationsStore.getState().reading).toEqual([]);
    });

    it('does not bring it back when a read lands after', () => {
        const operations = operationsStore.getState();

        operations.reset();
        operations.beginRead('o1');
        operations.forget('o1');
        operations.finishRead('o1', OPERATION);

        expect(operationsStore.getState().operations).toEqual({});
    });

    it('leaves the resource without an entry when the read brought nothing', () => {
        const operations = operationsStore.getState();

        operations.reset();
        operations.beginRead('o1');
        operations.finishRead('o1', null);

        expect(operationsStore.getState().operations).toEqual({});
        expect(operationsStore.getState().reading).toEqual([]);
    });
});
