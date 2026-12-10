import { describe, expect, it } from 'vitest';

import { selectedPathsOf } from '../../src/builder/selected-paths-of.js';
import { lines } from '../support/builder-text.js';

describe('the paths a query marks', () => {
    it('keys every field, argument and typed fragment of the operation in course', () => {
        const query = lines(
            'query Q($e: Episode) {',
            '  hero(episode: $e) {',
            '    name',
            '    ... on Droid {',
            '      primaryFunction',
            '    }',
            '    ... {',
            '      id',
            '    }',
            '    ...F',
            '  }',
            '}',
            'fragment F on Character { friends { id } }',
        );
        const selected = selectedPathsOf({ query, variables: '' });

        expect(selected.operation).toBe('query');
        expect([...selected.keys]).toEqual([
            'hero',
            'hero(episode)',
            'hero/name',
            'hero/on:Droid',
            'hero/on:Droid/primaryFunction',
        ]);
    });

    it('reads the operation the name chooses', () => {
        const query = lines(
            'query A { version }',
            'mutation B { rate(id: 1, stars: 2) { stars } }',
        );
        const selected = selectedPathsOf({ query, variables: '', operationName: 'B' });

        expect(selected.operation).toBe('mutation');
        expect([...selected.keys]).toEqual(['rate', 'rate(id)', 'rate(stars)', 'rate/stars']);
    });

    it.each([
        ['a query that does not parse', 'query {', undefined],
        ['several operations and none chosen', 'query A { a } query B { b }', undefined],
        ['an empty query', '', undefined],
    ])('marks nothing for %s', (_case, query, operationName) => {
        expect(selectedPathsOf({ query, variables: '', operationName })).toEqual({
            operation: undefined,
            keys: new Set(),
        });
    });
});
