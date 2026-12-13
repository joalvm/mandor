import { describe, expect, it } from 'vitest';

import { operationDraftOf } from '../../../src/renderer/operation-composer/operation-composer-draft.js';

const OPERATION = {
    dirty: true,
    graphql: { query: 'subscription Tick { tick }', variables: '{}' },
    name: 'Tick',
    resource: 'mandor://local/events/item/operation/tick',
};

describe('the operation a draft carries (operationDraftOf)', () => {
    it('gives back the operation of a draft that has one, dirty flag included', () => {
        expect(operationDraftOf({ operation: OPERATION })).toEqual(OPERATION);
    });

    it.each([
        ['nothing', undefined],
        ['null', null],
        ['a draft of another shape', 'text'],
        ['a draft with no operation', { event: 'x' }],
        ['an operation that is no operation', { operation: { dirty: 'yes' } }],
        ['an operation whose block is no block', { operation: { ...OPERATION, graphql: 'text' } }],
    ])('gives back nothing for %s', (_what, draft) => {
        expect(operationDraftOf(draft)).toBeNull();
    });
});
