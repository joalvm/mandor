import { describe, expect, it } from 'vitest';

import type { BuilderText } from '../../src/builder/builder-document.js';
import { withArgument } from '../../src/builder/with-argument.js';
import type { OperationKind } from '../../src/tree/field-path.js';
import { lines, pathOf, textOf } from '../support/builder-text.js';
import { sagaSchema } from '../support/saga-schema.js';

const schema = sagaSchema();

function unmark(
    query: string,
    field: string,
    argument: string,
    operation: OperationKind = 'query',
): BuilderText {
    const text = { query, variables: '{"keep": 1}', operationName: 'Q' };
    const target = { operation, path: pathOf(field), argument };

    return textOf(withArgument(text, schema, target, false));
}

const SEARCH = lines(
    'query Q($text: String!, $first: Int) {',
    '  search(text: $text, first: $first) {',
    '    __typename',
    '  }',
    '}',
);

describe('unmarking an argument', () => {
    it('takes out the argument, its parentheses and the definition it alone used', () => {
        const query = lines(
            'query Q($episode: Episode) {',
            '  hero(episode: $episode) {',
            '    name',
            '  }',
            '}',
        );

        expect(unmark(query, 'hero', 'episode')).toEqual({
            query: lines('query Q {', '  hero {', '    name', '  }', '}'),
            variables: '{"keep": 1}',
            operationName: 'Q',
        });
    });

    it('takes out a first argument with the comma after it', () => {
        expect(unmark(SEARCH, 'search', 'text').query).toBe(
            lines(
                'query Q($first: Int) {',
                '  search(first: $first) {',
                '    __typename',
                '  }',
                '}',
            ),
        );
    });

    it('takes out a last argument with the comma before it', () => {
        expect(unmark(SEARCH, 'search', 'first').query).toBe(
            lines(
                'query Q($text: String!) {',
                '  search(text: $text) {',
                '    __typename',
                '  }',
                '}',
            ),
        );
    });

    it('keeps a definition something else still uses', () => {
        const query = lines(
            'query Q($id: ID!) {',
            '  droid(id: $id) {',
            '    name',
            '  }',
            '  stats(ids: [$id]) {',
            '    count',
            '  }',
            '}',
        );

        expect(unmark(query, 'droid', 'id').query).toBe(
            lines(
                'query Q($id: ID!) {',
                '  droid {',
                '    name',
                '  }',
                '  stats(ids: [$id]) {',
                '    count',
                '  }',
                '}',
            ),
        );
    });

    it('takes the argument out of every selection of the field, through fragments', () => {
        const query = lines(
            'query Q($unit: Unit) {',
            '  hero {',
            '    name',
            '    ... on Human {',
            '      height(unit: $unit)',
            '      tall: height(unit: METER)',
            '    }',
            '  }',
            '}',
        );

        expect(unmark(query, 'hero/on:Human/height', 'unit').query).toBe(
            lines(
                'query Q {',
                '  hero {',
                '    name',
                '    ... on Human {',
                '      height',
                '      tall: height',
                '    }',
                '  }',
                '}',
            ),
        );
    });

    it('leaves the query as it was when the operation in course does something else', () => {
        expect(unmark(SEARCH, 'rate', 'id', 'mutation').query).toBe(SEARCH);
    });
});
