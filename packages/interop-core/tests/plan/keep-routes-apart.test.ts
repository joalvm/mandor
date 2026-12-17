import { describe, expect, it } from 'vitest';

import { keepRoutesApart } from '../../src/plan/keep-routes-apart.js';
import type { ImportResource } from '../../src/resource/import-resource.js';

function at(route: string, place: ImportResource['place'] = 'item'): ImportResource {
    return {
        place,
        itemKind: place === 'item' ? 'request' : null,
        route,
        name: route,
        fields: {},
        origin: { kind: 'openapi', sourceId: 's' },
        degradations: [],
    };
}

function routes(resources: readonly ImportResource[]): string[] {
    return resources.map(({ route }) => route);
}

describe('keeping the resources of an import on routes of their own', () => {
    it('leaves a move that clashes with nothing', () => {
        expect(routes(keepRoutesApart([at('a'), at('b')], [at('x'), at('b')]))).toEqual(['x', 'b']);
    });

    it('sends a moved resource back when it lands on one that stayed', () => {
        expect(routes(keepRoutesApart([at('a'), at('b')], [at('b'), at('b')]))).toEqual(['a', 'b']);
    });

    it('sends back both of two that landed on one route', () => {
        expect(
            routes(keepRoutesApart([at('a'), at('b'), at('c')], [at('x'), at('x'), at('c')])),
        ).toEqual(['a', 'b', 'c']);
    });

    it('goes on until nothing clashes, when sending one back makes another clash', () => {
        const brought = [at('a'), at('b')];

        expect(routes(keepRoutesApart(brought, [at('b'), at('a')]))).toEqual(['b', 'a']);
        expect(
            routes(keepRoutesApart([at('a'), at('b'), at('c')], [at('b'), at('c'), at('c')])),
        ).toEqual(['a', 'b', 'c']);
    });

    it('does not mistake one place for another, and does not touch what was never moved', () => {
        expect(
            routes(keepRoutesApart([at('a'), at('b', 'folder')], [at('b'), at('b', 'folder')])),
        ).toEqual(['b', 'b']);
        expect(routes(keepRoutesApart([at('a'), at('a')], [at('a'), at('a')]))).toEqual(['a', 'a']);
    });
});
