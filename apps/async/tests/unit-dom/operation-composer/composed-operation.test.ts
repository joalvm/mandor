import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    composedOperation,
    subscribeComposedOperations,
} from '../../../src/renderer/operation-composer/composed-operation.js';
import { operationComposerStore } from '../../../src/renderer/operation-composer/operation-composer-store.js';

const TICK = 'mandor://demo/events/item/operation/tick';
const BLOCK = { query: '{ a }', variables: '' };

beforeEach(() => {
    operationComposerStore.getState().reset();
});

describe('what a connection tab holds inside (composed-operation)', () => {
    it('is the operation of the collection its composer holds', () => {
        operationComposerStore
            .getState()
            .select('alpha', { graphql: BLOCK, name: 'Tick', resource: TICK });

        expect(composedOperation('alpha')).toBe(TICK);
        expect(composedOperation('beta')).toBeNull();
    });

    /** Free text is a draft with no file behind it: the tree lists nothing for it. */
    it('is nothing while the composer holds free text', () => {
        operationComposerStore.getState().setGraphql('alpha', BLOCK);

        expect(composedOperation('alpha')).toBeNull();
    });

    it('says when the composer took another operation, and stops saying it once let go', () => {
        const onChange = vi.fn();
        const stop = subscribeComposedOperations(onChange);

        operationComposerStore
            .getState()
            .select('alpha', { graphql: BLOCK, name: 'Tick', resource: TICK });

        expect(onChange).toHaveBeenCalledOnce();

        stop();
        operationComposerStore.getState().clear('alpha');

        expect(onChange).toHaveBeenCalledOnce();
    });
});
