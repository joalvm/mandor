import { describe, expect, it } from 'vitest';

import { importPlan } from '../../src/plan/import-plan.js';
import type { ImportResource } from '../../src/resource/import-resource.js';

const origin = { kind: 'openapi', sourceId: 'shop' } as const;

const kept: ImportResource = {
    place: 'item',
    itemKind: 'request',
    route: 'shop/kept',
    name: 'kept',
    fields: {},
    origin,
    degradations: [],
};

function removalOf(stored: { fingerprint?: string }, now: string) {
    const plan = importPlan(
        [kept],
        [
            {
                place: 'item',
                route: 'shop/gone',
                name: 'gone',
                origin: { ...origin, ...stored },
                fingerprint: now,
            },
        ],
        () => 'minted',
    );

    return plan.entries.find(({ class: each }) => each === 'removal');
}

describe('telling an edited removal from an intact one', () => {
    it('marks a removal whose item a person changed since the import wrote it', () => {
        expect(
            removalOf({ fingerprint: 'what-the-import-wrote' }, 'what-it-reads-now'),
        ).toMatchObject({ selected: false, edited: true });
    });

    it('marks a removal nobody touched as not edited, so --prune may take it', () => {
        expect(removalOf({ fingerprint: 'same' }, 'same')).toMatchObject({
            selected: false,
            edited: false,
        });
    });

    it('marks a removal with no stored fingerprint as not edited: nothing to compare', () => {
        expect(removalOf({}, 'what-it-reads-now')).toMatchObject({ edited: false });
    });
});
