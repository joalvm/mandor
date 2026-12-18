import { describe, expect, it } from 'vitest';

import { isUnchanged } from '../../src/plan/is-unchanged.js';
import { fingerprintOf } from '../../src/plan/fingerprint-of.js';
import { collectionFingerprint } from '../../src/resource/collection-fingerprint.js';
import { environmentFingerprint } from '../../src/resource/environment-fingerprint.js';
import type { ExistingResource } from '../../src/resource/existing-resource.js';
import type { ImportResource } from '../../src/resource/import-resource.js';
import { workspaceFingerprint } from '../../src/resource/workspace-fingerprint.js';

const SOURCE = { kind: 'openapi', sourceId: 'shop' } as const;

/** An item as its mapper hashes it: the name and every field it writes. */
function item(overrides: Partial<ImportResource> = {}): ImportResource {
    const fields = { method: 'GET', url: '{{host}}/orders' };

    return {
        place: 'item',
        itemKind: 'request',
        route: 'shop/orders',
        name: 'List orders',
        fields,
        origin: {
            ...SOURCE,
            key: 'listOrders',
            fingerprint: fingerprintOf({ name: 'List orders', ...fields }),
        },
        degradations: [],
        ...overrides,
    };
}

/** What the workspace holds once that resource was imported and nobody touched it. */
function itemHeld(resource: ImportResource = item()): ExistingResource {
    return {
        place: 'item',
        route: resource.route,
        name: resource.name,
        origin: resource.origin,
        fingerprint: resource.origin.fingerprint,
        itemKind: 'request',
    };
}

describe('telling that the workspace already holds what an import would write', () => {
    describe('an item', () => {
        it('is unchanged when the claim and the content are what the import writes', () => {
            expect(isUnchanged(itemHeld(), item())).toBe(true);
        });

        it('changes when a person edited it since: what it reads now is not what was written', () => {
            expect(isUnchanged({ ...itemHeld(), fingerprint: 'edited-by-hand' }, item())).toBe(
                false,
            );
        });

        it('changes when the document changed it: the claim holds the old hash', () => {
            const before = item();
            const fields = { method: 'GET', url: '{{host}}/orders?limit=10' };
            const now = item({
                fields,
                origin: {
                    ...SOURCE,
                    key: 'listOrders',
                    fingerprint: fingerprintOf({ name: 'List orders', ...fields }),
                },
            });

            expect(isUnchanged(itemHeld(before), now)).toBe(false);
        });

        it('changes when the person edited it to what the document now says, because the claim is old', () => {
            const fields = { method: 'GET', url: '{{host}}/orders?limit=10' };
            const now = item({
                fields,
                origin: {
                    ...SOURCE,
                    key: 'listOrders',
                    fingerprint: fingerprintOf({ name: 'List orders', ...fields }),
                },
            });

            expect(
                isUnchanged({ ...itemHeld(item()), fingerprint: now.origin.fingerprint }, now),
            ).toBe(false);
        });

        it('changes when the key the claim keeps is not the one the import writes', () => {
            const held = itemHeld();

            expect(
                isUnchanged(
                    { ...held, origin: { ...SOURCE, fingerprint: held.fingerprint } },
                    item(),
                ),
            ).toBe(false);
        });

        it('changes when the kind of the item is not the one the import writes', () => {
            expect(isUnchanged({ ...itemHeld(), itemKind: 'message' }, item())).toBe(false);
        });

        it('changes when its mapper hashed less than it writes, because the rest is not compared', () => {
            const partial = item({
                origin: { ...SOURCE, key: 'listOrders', fingerprint: fingerprintOf({ name: 'x' }) },
            });

            expect(isUnchanged(itemHeld(partial), partial)).toBe(false);
        });

        it('changes when its mapper hashed nothing', () => {
            const bare = item({ origin: { ...SOURCE, key: 'listOrders' } });

            expect(isUnchanged({ ...itemHeld(bare), fingerprint: 'anything' }, bare)).toBe(false);
        });

        it('changes when the workspace holds it with no claim at all', () => {
            expect(isUnchanged({ ...itemHeld(), origin: undefined }, item())).toBe(false);
        });
    });

    describe('a collection, an environment, a workspace file and a GraphQL schema', () => {
        const environment: ImportResource = {
            place: 'environment',
            itemKind: null,
            route: 'production',
            name: 'Production',
            fields: { name: 'Production', variables: [{ name: 'host' }] },
            origin: {
                ...SOURCE,
                fingerprint: environmentFingerprint({
                    name: 'Production',
                    variables: [{ name: 'host' }],
                }),
            },
            degradations: [],
        };
        const collection: ImportResource = {
            place: 'collection',
            itemKind: null,
            route: 'shop',
            name: 'Shop',
            fields: { name: 'Shop', description: 'Orders and payments' },
            origin: {
                ...SOURCE,
                fingerprint: collectionFingerprint({
                    name: 'Shop',
                    description: 'Orders and payments',
                }),
            },
            degradations: [],
        };
        const workspace: ImportResource = {
            place: 'workspace',
            itemKind: null,
            route: '.',
            name: 'Shop',
            fields: { auth: { type: 'bearer', token: '{{token}}' } },
            origin: {
                ...SOURCE,
                fingerprint: workspaceFingerprint({ auth: { type: 'bearer', token: '{{token}}' } }),
            },
            degradations: [],
        };
        const schemaFields = { name: 'Orders', sdl: 'type Query { orders: [Order] }' };
        const schema: ImportResource = {
            place: 'graphql-schema',
            itemKind: null,
            route: 'orders',
            name: 'Orders',
            fields: schemaFields,
            origin: { ...SOURCE, fingerprint: fingerprintOf(schemaFields) },
            degradations: [],
        };

        it.each([
            ['collection', collection],
            ['environment', environment],
            ['workspace', workspace],
            ['graphql-schema', schema],
        ])(
            'holds that a %s is unchanged only when claim and content are what is written',
            (_place, resource) => {
                const held: ExistingResource = {
                    place: resource.place,
                    route: resource.route,
                    name: resource.name,
                    origin: resource.origin,
                    fingerprint: resource.origin.fingerprint,
                };

                expect(isUnchanged(held, resource)).toBe(true);
                expect(isUnchanged({ ...held, fingerprint: 'edited-by-hand' }, resource)).toBe(
                    false,
                );
                expect(
                    isUnchanged({ ...held, origin: { ...SOURCE, fingerprint: 'older' } }, resource),
                ).toBe(false);
            },
        );

        it.each([
            ['collection', collection],
            ['environment', environment],
            ['workspace', workspace],
            ['graphql-schema', schema],
        ])(
            'holds that a %s of another source or kind is not the one written',
            (_place, resource) => {
                const { fingerprint } = resource.origin;
                const held: ExistingResource = {
                    place: resource.place,
                    route: resource.route,
                    name: resource.name,
                    origin: resource.origin,
                    fingerprint,
                };

                expect(
                    isUnchanged(
                        { ...held, origin: { ...resource.origin, sourceId: 'billing' } },
                        resource,
                    ),
                ).toBe(false);
                expect(
                    isUnchanged(
                        { ...held, origin: { ...resource.origin, kind: 'asyncapi' } },
                        resource,
                    ),
                ).toBe(false);
                expect(isUnchanged({ ...held, origin: undefined }, resource)).toBe(false);
            },
        );

        it.each([
            ['collection', collection],
            ['environment', environment],
            ['workspace', workspace],
            ['graphql-schema', schema],
        ])('holds that a %s whose mapper hashed nothing is never unchanged', (_place, resource) => {
            const bare: ImportResource = { ...resource, origin: SOURCE };
            const held: ExistingResource = {
                place: resource.place,
                route: resource.route,
                name: resource.name,
                origin: SOURCE,
            };

            expect(isUnchanged(held, bare)).toBe(false);
        });
    });
});
