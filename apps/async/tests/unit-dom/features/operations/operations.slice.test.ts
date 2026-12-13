import { describe, expect, it } from 'vitest';

import { initialOperationsSlice } from '../../../../src/renderer/features/operations/operations.slice.js';

describe('the starting point of the operations slice', () => {
    it('holds no operation and no read in flight', () => {
        expect(initialOperationsSlice()).toEqual({ operations: {}, reading: [] });
    });

    /** A store born from a shared object would leak what one origin fed into the next. */
    it('hands out a fresh slice each time', () => {
        const first = initialOperationsSlice();

        first.reading.push('mandor://demo/events/item/tick');

        expect(initialOperationsSlice().reading).toEqual([]);
    });
});
