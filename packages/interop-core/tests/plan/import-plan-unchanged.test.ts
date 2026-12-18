import { describe, expect, it } from 'vitest';

import { fingerprintOf } from '../../src/plan/fingerprint-of.js';
import { importPlan } from '../../src/plan/import-plan.js';
import { collectionFingerprint } from '../../src/resource/collection-fingerprint.js';
import type { ExistingResource } from '../../src/resource/existing-resource.js';
import type { ImportResource } from '../../src/resource/import-resource.js';

const SOURCE = { kind: 'openapi', sourceId: 'shop' } as const;

function itemOf(url: string): ImportResource {
    const fields = { method: 'GET', url };

    return {
        place: 'item',
        itemKind: 'request',
        route: 'shop/orders',
        name: 'List orders',
        fields,
        origin: { ...SOURCE, fingerprint: fingerprintOf({ name: 'List orders', ...fields }) },
        degradations: [],
    };
}

function heldOf(resource: ImportResource, now: string | undefined): ExistingResource {
    return {
        place: resource.place,
        route: resource.route,
        name: resource.name,
        origin: resource.origin,
        fingerprint: now,
        itemKind: 'request',
    };
}

function updateOf(resource: ImportResource, held: ExistingResource) {
    return importPlan([resource], [held], () => 'minted').entries[0];
}

describe('telling an update that changes nothing', () => {
    it('marks the update of what the workspace already holds exactly as the import writes it', () => {
        const resource = itemOf('{{host}}/orders');

        expect(updateOf(resource, heldOf(resource, resource.origin.fingerprint))).toMatchObject({
            class: 'update',
            selected: true,
            unchanged: true,
        });
    });

    it('does not mark an update when the document changed since the import wrote it', () => {
        const before = itemOf('{{host}}/orders');
        const now = itemOf('{{host}}/orders?limit=10');
        const entry = updateOf(now, heldOf(before, before.origin.fingerprint));

        expect(entry).toMatchObject({ class: 'update', selected: true });
        expect(entry).not.toHaveProperty('unchanged');
    });

    it('does not mark an update of what a person edited since, which also starts out unticked', () => {
        const resource = itemOf('{{host}}/orders');
        const entry = updateOf(resource, heldOf(resource, 'edited-by-hand'));

        expect(entry).toMatchObject({ class: 'update', selected: false });
        expect(entry).not.toHaveProperty('unchanged');
    });

    it('marks a folder whose file holds the name and the settings the import writes', () => {
        const folder: ImportResource = {
            place: 'folder',
            itemKind: null,
            route: 'shop/orders',
            name: 'Orders',
            fields: { description: 'Everything about orders' },
            origin: SOURCE,
            degradations: [],
        };
        const entry = updateOf(folder, {
            place: 'folder',
            route: 'shop/orders',
            name: 'Orders',
            fingerprint: collectionFingerprint({
                name: 'Orders',
                description: 'Everything about orders',
            }),
        });

        expect(entry).toMatchObject({ class: 'update', selected: true, unchanged: true });
    });

    it('does not mark an item a person renamed in the app: the import would write its name back', () => {
        const fields = { method: 'GET', url: '{{host}}/orders' };
        const origin = {
            ...SOURCE,
            key: 'listOrders',
            fingerprint: fingerprintOf({ name: 'List orders', ...fields }),
        };
        const resource = { ...itemOf('{{host}}/orders'), origin };
        const renamed = {
            ...heldOf(resource, fingerprintOf({ name: 'Ordenes', ...fields })),
            route: 'shop/ordenes',
            name: 'Ordenes',
        };
        const entry = updateOf(resource, renamed);

        expect(entry).toMatchObject({ class: 'update', route: 'shop/ordenes', selected: false });
        expect(entry).not.toHaveProperty('unchanged');
    });

    it('never marks an add, a conflict or a removal', () => {
        const resource = itemOf('{{host}}/orders');
        const plan = importPlan(
            [resource, { ...resource, route: 'shop/taken', name: 'Taken' }],
            [
                { place: 'item', route: 'shop/taken', name: 'Taken' },
                { ...heldOf(resource, 'x'), route: 'shop/gone', name: 'Gone' },
            ],
            () => 'minted',
        );

        expect(plan.entries.map(({ class: each }) => each)).toEqual(['add', 'conflict', 'removal']);
        expect(plan.entries.some((entry) => 'unchanged' in entry)).toBe(false);
    });
});
