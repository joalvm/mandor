import { success } from '@mandor/ipc';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { asyncBridge } from '../../../../../src/renderer/app/async-bridge.js';
import { composerEventsStore } from '../../../../../src/renderer/events/composer-events-store.js';
import {
    composedItem,
    composerHoldsUnsaved,
    saveComposed,
    subscribeComposedItems,
} from '../../../../../src/renderer/features/connections/lib/composed-item.js';
import { operationComposerStore } from '../../../../../src/renderer/operation-composer/operation-composer-store.js';

const EVENT = 'mandor://demo/events/item/message/saludo';
const OPERATION = 'mandor://demo/events/item/operation/tick';
const BLOCK = { query: '{ a }', variables: '' };

function holdEvent(): void {
    composerEventsStore.getState().select('alpha', {
        eventName: 'Saludo',
        eventResource: EVENT,
        payload: 'hola',
        payloadType: 'json',
        schema: '',
    });
}

function holdOperation(): void {
    operationComposerStore
        .getState()
        .select('alpha', { graphql: BLOCK, name: 'Tick', resource: OPERATION });
}

beforeEach(() => {
    composerEventsStore.getState().reset();
    operationComposerStore.getState().reset();
});

describe('what a connection tab holds inside, event or operation', () => {
    it('is the raw event when it holds one, and the operation otherwise', () => {
        expect(composedItem('alpha')).toBeNull();

        holdOperation();

        expect(composedItem('alpha')).toBe(OPERATION);

        holdEvent();

        expect(composedItem('alpha')).toBe(EVENT);
    });

    it('hears either composer change, and neither once let go', () => {
        const onChange = vi.fn();
        const stop = subscribeComposedItems(onChange);

        holdEvent();
        holdOperation();

        expect(onChange).toHaveBeenCalledTimes(2);

        stop();
        composerEventsStore.getState().clear('alpha');
        operationComposerStore.getState().clear('alpha');

        expect(onChange).toHaveBeenCalledTimes(2);
    });

    it('holds an unsaved edit when either composer does', () => {
        holdOperation();

        expect(composerHoldsUnsaved('alpha')).toBe(false);

        operationComposerStore.getState().setGraphql('alpha', { ...BLOCK, query: '{ b }' });

        expect(composerHoldsUnsaved('alpha')).toBe(true);

        operationComposerStore.getState().markSaved('alpha');
        holdEvent();
        composerEventsStore.getState().setPayload('alpha', 'adiós');

        expect(composerHoldsUnsaved('alpha')).toBe(true);
    });

    it('saves each composer into its own file', async () => {
        const readItem = vi
            .spyOn(asyncBridge.collections, 'readItem')
            .mockResolvedValue(success({ kind: 'operation', name: 'tick' }));
        const writeItem = vi
            .spyOn(asyncBridge.collections, 'writeItem')
            .mockResolvedValue(success({}));

        holdOperation();
        operationComposerStore.getState().setGraphql('alpha', { ...BLOCK, query: '{ b }' });
        holdEvent();
        composerEventsStore.getState().setPayload('alpha', 'adiós');

        expect(await saveComposed('alpha')).toBeNull();
        expect(writeItem).toHaveBeenCalledTimes(2);
        expect(composerHoldsUnsaved('alpha')).toBe(false);

        readItem.mockRestore();
        writeItem.mockRestore();
    });
});
