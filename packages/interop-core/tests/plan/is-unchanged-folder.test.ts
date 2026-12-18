import { describe, expect, it } from 'vitest';

import { fingerprintOf } from '../../src/plan/fingerprint-of.js';
import { isUnchanged } from '../../src/plan/is-unchanged.js';
import { collectionFingerprint } from '../../src/resource/collection-fingerprint.js';
import type { ExistingResource } from '../../src/resource/existing-resource.js';
import type { ImportResource } from '../../src/resource/import-resource.js';

const SOURCE = { kind: 'openapi', sourceId: 'shop' } as const;

describe('telling that a folder, and what is never compared, hold what an import writes', () => {
    describe('a folder', () => {
        const fields = { description: 'Everything about orders' };
        const folder: ImportResource = {
            place: 'folder',
            itemKind: null,
            route: 'shop/orders',
            name: 'Orders',
            fields,
            origin: SOURCE,
            degradations: [],
        };
        const held: ExistingResource = {
            place: 'folder',
            route: 'shop/orders',
            name: 'Orders',
            fingerprint: collectionFingerprint({ name: 'Orders', ...fields }),
        };

        it('is unchanged when its file already holds the name and the settings the import writes', () => {
            expect(isUnchanged(held, folder)).toBe(true);
        });

        it('is unchanged when the document says nothing of it and the file holds only its name', () => {
            expect(
                isUnchanged(
                    { ...held, fingerprint: collectionFingerprint({ name: 'Orders' }) },
                    { ...folder, fields: {} },
                ),
            ).toBe(true);
        });

        it('changes when the name is another', () => {
            expect(isUnchanged(held, { ...folder, name: 'Purchases' })).toBe(false);
        });

        it('changes when a setting is another', () => {
            expect(
                isUnchanged(held, { ...folder, fields: { description: 'Another description' } }),
            ).toBe(false);
        });

        it('changes when the workspace reads nothing of it', () => {
            expect(isUnchanged({ ...held, fingerprint: undefined }, folder)).toBe(false);
        });
    });

    describe('what cannot be compared reliably', () => {
        // A connection file holds more than its fingerprint hashes, a note carries no claim, and
        // globals are merged into what is there.
        it.each(['connection', 'doc', 'globals'] as const)(
            'never calls a %s unchanged',
            (place) => {
                const fields = { name: 'x' };
                const fingerprint = fingerprintOf(fields);
                const resource: ImportResource = {
                    place,
                    itemKind: null,
                    route: 'x',
                    name: 'x',
                    fields,
                    origin: { ...SOURCE, fingerprint },
                    degradations: [],
                };

                expect(
                    isUnchanged(
                        { place, route: 'x', name: 'x', origin: resource.origin, fingerprint },
                        resource,
                    ),
                ).toBe(false);
            },
        );
    });
});
