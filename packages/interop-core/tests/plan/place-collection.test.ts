import { describe, expect, it } from 'vitest';

import { importPlan } from '../../src/plan/import-plan.js';
import { placeCollection } from '../../src/plan/place-collection.js';
import type { ExistingResource } from '../../src/resource/existing-resource.js';
import type { ImportResource } from '../../src/resource/import-resource.js';

const origin = { kind: 'openapi', sourceId: 'tienda@1' } as const;

function resource(place: ImportResource['place'], route: string): ImportResource {
    return {
        place,
        itemKind: place === 'item' ? 'request' : null,
        route,
        name: route,
        fields: {},
        origin,
        degradations: [],
    };
}

const DOCUMENT = [
    resource('workspace', ''),
    resource('collection', 'tienda'),
    resource('folder', 'tienda/mascotas'),
    resource('item', 'tienda/mascotas/listar'),
    resource('item', 'tienda/salud'),
];

function routesOf(resources: readonly ImportResource[]): string[] {
    return resources.map((each) => each.route);
}

function mint(): string {
    return 'k3m9x2q7a4bd';
}

describe('where the collection of an import lands', () => {
    it('files a collection nobody holds under a freshly minted id', () => {
        expect(routesOf(placeCollection(DOCUMENT, [], mint))).toEqual([
            '',
            'k3m9x2q7a4bd',
            'k3m9x2q7a4bd/mascotas',
            'k3m9x2q7a4bd/mascotas/listar',
            'k3m9x2q7a4bd/salud',
        ]);
    });

    it('lands on the collection the same document wrote, even after a rename', () => {
        const existing: ExistingResource[] = [
            { place: 'collection', route: 'mi-tienda', name: 'Mi tienda', origin },
        ];

        expect(routesOf(placeCollection(DOCUMENT, existing, mint))).toEqual([
            '',
            'mi-tienda',
            'mi-tienda/mascotas',
            'mi-tienda/mascotas/listar',
            'mi-tienda/salud',
        ]);
    });

    it('mints its own id beside a collection someone else holds', () => {
        const existing: ExistingResource[] = [
            { place: 'collection', route: 'tienda', name: 'Tienda' },
        ];

        expect(routesOf(placeCollection(DOCUMENT, existing, mint))).toEqual([
            '',
            'k3m9x2q7a4bd',
            'k3m9x2q7a4bd/mascotas',
            'k3m9x2q7a4bd/mascotas/listar',
            'k3m9x2q7a4bd/salud',
        ]);
    });

    it('draws the id only when the collection has no home yet', () => {
        const existing: ExistingResource[] = [
            { place: 'collection', route: 'mi-tienda', name: 'Mi tienda', origin },
        ];
        let drawn = 0;

        placeCollection(DOCUMENT, existing, () => {
            drawn += 1;

            return 'unused';
        });

        expect(drawn).toBe(0);
    });

    it('moves only what sits under the collection', () => {
        const existing: ExistingResource[] = [
            { place: 'collection', route: 'tienda', name: 'Tienda' },
        ];
        const outside = resource('item', 'tiendas/listar');

        expect(
            placeCollection([resource('collection', 'tienda'), outside], existing, mint)[1],
        ).toBe(outside);
    });

    it('leaves a document with no collection as it came', () => {
        const resources = [resource('workspace', '')];

        expect(placeCollection(resources, [], mint)).toBe(resources);
    });

    it('never plans a conflict over a collection a person made', () => {
        const plan = importPlan(
            DOCUMENT,
            [
                { place: 'collection', route: 'tienda', name: 'Tienda' },
                { place: 'folder', route: 'tienda/mascotas', name: 'Mascotas' },
            ],
            mint,
        );

        expect(plan.entries.filter((entry) => entry.class === 'conflict')).toEqual([]);
        expect(plan.entries.filter((entry) => entry.class === 'removal')).toEqual([]);
    });
});

/** The own format carries every collection of a workspace in one document, and no id for any. */
describe('where each collection of an import that carries several lands', () => {
    const SEVERAL = [
        resource('collection', 'tienda'),
        resource('item', 'tienda/listar'),
        resource('collection', 'pagos'),
        resource('folder', 'pagos/tarjetas'),
        resource('item', 'pagos/tarjetas/cobrar'),
    ];

    function minting(): () => string {
        const ids = ['a1', 'b2'];

        return () => ids.shift() ?? 'none';
    }

    function own(route: string, name: string): ExistingResource {
        return { place: 'collection', route, name, origin };
    }

    it('files each one under an id of its own', () => {
        expect(routesOf(placeCollection(SEVERAL, [], minting()))).toEqual([
            'a1',
            'a1/listar',
            'b2',
            'b2/tarjetas',
            'b2/tarjetas/cobrar',
        ]);
    });

    it('finds each one the same document wrote by its name', () => {
        const existing = [own('k2', 'pagos'), own('k1', 'tienda')];

        expect(routesOf(placeCollection(SEVERAL, existing, minting()))).toEqual([
            'k1',
            'k1/listar',
            'k2',
            'k2/tarjetas',
            'k2/tarjetas/cobrar',
        ]);
    });

    /** Only one left on each side: the one the person renamed is the one the document still has. */
    it('lands the only one left on the only one of its source left, renamed or not', () => {
        const existing = [own('k1', 'tienda'), own('k2', 'Cobros')];

        expect(routesOf(placeCollection(SEVERAL, existing, minting()))[2]).toBe('k2');
    });

    /** Two renamed cannot be told apart: neither lands on the other's collection. */
    it('files under a new id each one whose collection cannot be told among several', () => {
        const existing = [own('k1', 'Ventas'), own('k2', 'Cobros')];

        expect(routesOf(placeCollection(SEVERAL, existing, minting()))).toEqual([
            'a1',
            'a1/listar',
            'b2',
            'b2/tarjetas',
            'b2/tarjetas/cobrar',
        ]);
    });
});
