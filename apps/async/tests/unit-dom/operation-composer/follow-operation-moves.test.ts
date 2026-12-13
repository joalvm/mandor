import { shellStore } from '@mandor/shell';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { followOperationMoves } from '../../../src/renderer/operation-composer/follow-operation-moves.js';
import { operationComposerStore } from '../../../src/renderer/operation-composer/operation-composer-store.js';

const TICK = 'mandor://demo/events/item/ops/tick';
const RENAMED = 'mandor://demo/events/item/ops/tick-rapido';
const FOLDER = 'mandor://demo/events/item/ops';
const ARCHIVE = 'mandor://demo/events/item/archivo';
const ARCHIVED = 'mandor://demo/events/item/archivo/tick';

let stop = (): void => undefined;

function holding(resource: string): void {
    operationComposerStore
        .getState()
        .select('alpha', { graphql: { query: '{ a }', variables: '' }, name: 'Tick', resource });
}

function held(): string {
    return operationComposerStore.getState().byConnection['alpha']?.resource ?? '';
}

beforeEach(() => {
    operationComposerStore.getState().reset();
    stop = followOperationMoves();
});

afterEach(() => {
    stop();
    operationComposerStore.getState().reset();
});

/** Renaming an operation while it is open is a rename, not a close: the composer keeps the address. */
describe('an operation renamed while a composer holds it', () => {
    it('is held under the name it has now', () => {
        holding(TICK);

        shellStore.getState().moveResource(TICK, RENAMED);

        expect(held()).toBe(RENAMED);
    });

    it('follows the folder it was in when the folder is what was renamed', () => {
        holding(TICK);

        shellStore.getState().moveResource(FOLDER, ARCHIVE);

        expect(held()).toBe(ARCHIVED);
    });

    it('leaves the free text of a composer that holds no file alone', () => {
        operationComposerStore.getState().setGraphql('alpha', { query: '{ a }', variables: '' });

        shellStore.getState().moveResource(TICK, RENAMED);

        expect(held()).toBe('');
    });

    it('stops following once the registration is let go', () => {
        holding(TICK);
        stop();

        shellStore.getState().moveResource(TICK, RENAMED);

        expect(held()).toBe(TICK);
    });
});
