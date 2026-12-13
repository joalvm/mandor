import { describe, expect, it } from 'vitest';

import { searchRowsOf } from '../../src/lib/search-rows-of.js';

describe('the lines of the results of a search', () => {
    it('lists the type on screen, then the types, then the fields, written as GraphiQL does', () => {
        const rows = searchRowsOf({
            within: [
                { type: 'Query', field: 'hero' },
                {
                    type: 'Query',
                    field: 'droid',
                    argument: { name: 'heroId', typeLabel: 'ID!' },
                },
            ],
            types: ['Hero'],
            fields: [
                { type: 'Hero', field: 'heroic' },
                { type: 'Ship', field: 'pilot', argument: { name: 'hero', typeLabel: 'Hero' } },
            ],
        });

        expect(rows).toEqual([
            {
                key: 'within:hero',
                label: 'hero',
                other: false,
                opens: { type: 'Query', field: 'hero' },
            },
            {
                key: 'within:droid(heroId: ID!)',
                label: 'droid(heroId: ID!)',
                other: false,
                opens: { type: 'Query', field: 'droid' },
            },
            { key: 'type:Hero', label: 'Hero', other: true, opens: { type: 'Hero' } },
            {
                key: 'field:Hero.heroic',
                label: 'Hero.heroic',
                other: true,
                opens: { type: 'Hero', field: 'heroic' },
            },
            {
                key: 'field:Ship.pilot(hero: Hero)',
                label: 'Ship.pilot(hero: Hero)',
                other: true,
                opens: { type: 'Ship', field: 'pilot' },
            },
        ]);
    });
});
