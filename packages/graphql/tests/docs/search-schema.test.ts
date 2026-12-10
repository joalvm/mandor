import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';

import { searchSchema } from '../../src/docs/search-schema.js';

const STARS = buildSchema(`
  type Query { star: Star, stars: [Star], lodestar: Int }
  type Star { id: ID }
  type Starship { id: ID }
  input Filter { starred: Boolean }
  interface Shining { starlight: Int }
  enum Kind { STAR }
`);

describe('searching a schema the way GraphiQL does', () => {
    it('puts an exact name before one it starts with, before one that only holds it', () => {
        expect(searchSchema(STARS, 'star')).toEqual({
            within: [],
            types: ['Star', 'Starship'],
            fields: [
                { type: 'Query', field: 'star' },
                { type: 'Query', field: 'stars' },
                { type: 'Filter', field: 'starred' },
                { type: 'Shining', field: 'starlight' },
                { type: 'Query', field: 'lodestar' },
            ],
        });
    });

    it('matches without telling capitals apart', () => {
        expect(searchSchema(STARS, 'STAR')).toEqual(searchSchema(STARS, 'star'));
    });

    it('keeps the fields of the type on screen apart, and leaves that type out', () => {
        expect(searchSchema(STARS, 'star', 'Query')).toEqual({
            within: [
                { type: 'Query', field: 'star' },
                { type: 'Query', field: 'stars' },
                { type: 'Query', field: 'lodestar' },
            ],
            types: ['Star', 'Starship'],
            fields: [
                { type: 'Filter', field: 'starred' },
                { type: 'Shining', field: 'starlight' },
            ],
        });
        expect(searchSchema(STARS, 'star', 'Star').types).toEqual(['Starship']);
    });

    it('searches as from the root when the type on screen is not in the schema', () => {
        expect(searchSchema(STARS, 'star', 'Nothing')).toEqual(searchSchema(STARS, 'star'));
    });

    it('searches the types and the fields of introspection too', () => {
        const found = searchSchema(STARS, 'querytype');

        expect(found.fields).toEqual([{ type: '__Schema', field: 'queryType' }]);
        expect(searchSchema(STARS, '__schema').types).toEqual(['__Schema']);
    });

    it('matches everything with no text, in the order it reads the schema', () => {
        const found = searchSchema(STARS, '', 'Query');

        expect(found.within.map(({ field }) => field)).toEqual(['star', 'stars', 'lodestar']);
        expect(found.types).toEqual(
            Object.keys(STARS.getTypeMap()).filter((name) => name !== 'Query'),
        );
        expect(found.fields[0]).toEqual({ type: 'Star', field: 'id' });
    });
});

describe('the arguments of a search', () => {
    it('shows each argument that matches better than its field, in place of the field', () => {
        const schema = buildSchema(
            'type Query { hero(episode: Int, epic: String, id: ID): Int, episodes: Int }',
        );

        expect(searchSchema(schema, 'epi').fields).toEqual([
            { type: 'Query', field: 'hero', argument: { name: 'episode', typeLabel: 'Int' } },
            { type: 'Query', field: 'hero', argument: { name: 'epic', typeLabel: 'String' } },
            { type: 'Query', field: 'episodes' },
        ]);
    });

    it('ranks an argument by its own match', () => {
        const schema = buildSchema('type Query { epics(epi: [Int!]): Int, epilogue: Int }');

        expect(searchSchema(schema, 'epi').fields).toEqual([
            { type: 'Query', field: 'epics', argument: { name: 'epi', typeLabel: '[Int!]' } },
            { type: 'Query', field: 'epilogue' },
        ]);
    });

    it('keeps the field when no argument matches better than it', () => {
        const schema = buildSchema('type Query { epi(epi: Int): Int, epics(epix: Int): Int }');

        expect(searchSchema(schema, 'epi').fields).toEqual([
            { type: 'Query', field: 'epi' },
            { type: 'Query', field: 'epics' },
        ]);
    });
});

describe('how much a search gives', () => {
    it('stops at a hundred results, the better ones first', () => {
        const items = Array.from(
            { length: 150 },
            (_, index) => `type Item${String(index)} { id: ID }`,
        );
        const found = searchSchema(
            buildSchema(`type Query { item: Int } ${items.join(' ')}`),
            'item',
        );

        expect(found.fields).toEqual([{ type: 'Query', field: 'item' }]);
        expect(found.types).toHaveLength(99);
        expect(found.types[0]).toBe('Item0');
        expect(found.types.at(-1)).toBe('Item98');
    });

    it('gives no more than a hundred when everything matches', () => {
        const fields = Array.from({ length: 120 }, (_, index) => `f${String(index)}: Int`);
        const schema = buildSchema(`type Query { ${fields.join(' ')} }`);

        expect(searchSchema(schema, '', 'Query').within).toHaveLength(100);
        expect(searchSchema(schema, '').fields).toHaveLength(
            100 - Object.keys(schema.getTypeMap()).length,
        );
    });
});
