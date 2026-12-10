import { describe, expect, it } from 'vitest';

import type { BuilderText } from '../../src/builder/builder-document.js';
import { withField } from '../../src/builder/with-field.js';
import type { OperationKind } from '../../src/tree/field-path.js';
import { lines, pathOf, textOf } from '../support/builder-text.js';
import { sagaSchema } from '../support/saga-schema.js';

const schema = sagaSchema();

function mark(
    query: string,
    path: string,
    operation: OperationKind = 'query',
    operationName?: string,
): BuilderText {
    const text = { query, variables: '{}', operationName };

    return textOf(withField(text, schema, { operation, path: pathOf(path) }, true));
}

describe('marking a field', () => {
    it('opens a named operation in an empty query', () => {
        expect(mark('', 'version')).toEqual({
            query: lines('query Query1 {', '  version', '}'),
            variables: '{}',
            operationName: 'Query1',
        });
    });

    it('adds the field last in its set, on a line of its own at the indentation of its siblings', () => {
        expect(mark(lines('query Q {', '  hero {', '    name', '  }', '}', ''), 'hero/id')).toEqual(
            {
                query: lines('query Q {', '  hero {', '    name', '    id', '  }', '}', ''),
                variables: '{}',
                operationName: 'Q',
            },
        );
    });

    it('adds the way to the field, and enters a composite field with __typename', () => {
        expect(mark(lines('query Q {', '  version', '}'), 'hero/friends').query).toBe(
            lines(
                'query Q {',
                '  version',
                '  hero {',
                '    friends {',
                '      __typename',
                '    }',
                '  }',
                '}',
            ),
        );
    });

    it('replaces a lone __typename with the first real field', () => {
        expect(
            mark(lines('query Q {', '  hero {', '    __typename', '  }', '}'), 'hero/name').query,
        ).toBe(lines('query Q {', '  hero {', '    name', '  }', '}'));
    });

    it('does not repeat a field already selected, under any alias', () => {
        expect(mark('query Q { h: hero { name } }', 'hero/name')).toEqual({
            query: 'query Q { h: hero { name } }',
            variables: '{}',
            operationName: 'Q',
        });
    });

    it('breaks open a set closed on the line of its last selection', () => {
        expect(mark('{ hero { name } }', 'hero/id')).toEqual({
            query: lines('{ hero { name', '  id', '} }'),
            variables: '{}',
            operationName: undefined,
        });
    });

    it('enters a concrete type through an inline fragment', () => {
        expect(
            mark(
                lines('query Q {', '  hero {', '    name', '  }', '}'),
                'hero/on:Droid/primaryFunction',
            ).query,
        ).toBe(
            lines(
                'query Q {',
                '  hero {',
                '    name',
                '    ... on Droid {',
                '      primaryFunction',
                '    }',
                '  }',
                '}',
            ),
        );
    });

    it('gives a set to a field written without one', () => {
        expect(mark(lines('query Q {', '  hero', '}'), 'hero/name').query).toBe(
            lines('query Q {', '  hero {', '    name', '  }', '}'),
        );
    });
});

describe('choosing where a marked field goes', () => {
    const twoRoots = lines(
        'query Q {',
        '  version',
        '}',
        '',
        'mutation M {',
        '  rate(id: 1, stars: 5) {',
        '    stars',
        '  }',
        '}',
    );

    it('goes to the first operation of the root it belongs to, and chooses it', () => {
        expect(mark(twoRoots, 'rate/note', 'mutation', 'Q')).toEqual({
            query: twoRoots.replace('    stars', lines('    stars', '    note')),
            variables: '{}',
            operationName: 'M',
        });
    });

    it('goes to the first operation of its root when several have no name chosen', () => {
        const two = lines('query A {', '  version', '}', '', 'query B {', '  version', '}');

        expect(mark(two, 'droid/id')).toEqual({
            query: lines(
                'query A {',
                '  version',
                '  droid {',
                '    id',
                '  }',
                '}',
                '',
                'query B {',
                '  version',
                '}',
            ),
            variables: '{}',
            operationName: 'A',
        });
    });

    it('appends an operation, a blank line after the last, when none does what the field needs', () => {
        expect(mark(lines('query Q {', '  version', '}', ''), 'rate/stars', 'mutation')).toEqual({
            query: lines(
                'query Q {',
                '  version',
                '}',
                '',
                'mutation Mutation1 {',
                '  rate {',
                '    stars',
                '  }',
                '}',
                '',
            ),
            variables: '{}',
            operationName: 'Mutation1',
        });
    });

    it.each([
        [lines('{', '  version', '}'), lines('query Query1 {', '  version', '}')],
        [lines('query {', '  version', '}'), lines('query Query1 {', '  version', '}')],
        [
            lines('query ($e: Episode) {', '  hero(episode: $e) {', '    name', '  }', '}'),
            lines('query Query1($e: Episode) {', '  hero(episode: $e) {', '    name', '  }', '}'),
        ],
    ])('names a lone anonymous operation before adding another to %j', (query, named) => {
        expect(mark(query, 'rate/stars', 'mutation').query).toBe(
            lines(named, '', 'mutation Mutation1 {', '  rate {', '    stars', '  }', '}'),
        );
    });

    it('takes the first number no operation has', () => {
        expect(mark('query Subscription1 { version }', 'reviewed/stars', 'subscription')).toEqual({
            query: lines(
                'query Subscription1 { version }',
                '',
                'subscription Subscription2 {',
                '  reviewed {',
                '    stars',
                '  }',
                '}',
            ),
            variables: '{}',
            operationName: 'Subscription2',
        });
    });
});

describe('the text around a marked field', () => {
    it('keeps the line breaks and the indentation the text uses', () => {
        expect(mark('query Q {\r\n\thero {\r\n\t\tname\r\n\t}\r\n}\r\n', 'hero/id').query).toBe(
            'query Q {\r\n\thero {\r\n\t\tname\r\n\t\tid\r\n\t}\r\n}\r\n',
        );
    });

    it('writes after the comment that closes the line of the last selection', () => {
        const query = lines(
            '# top',
            'query Q {',
            '  hero {',
            '    name # the name',
            '  }',
            '}',
            '',
        );

        expect(mark(query, 'hero/id').query).toBe(
            lines(
                '# top',
                'query Q {',
                '  hero {',
                '    name # the name',
                '    id',
                '  }',
                '}',
                '',
            ),
        );
    });
});

describe('a field the builder cannot mark', () => {
    it('refuses a query that does not parse, pointing at its first error', () => {
        const text = { query: 'query {', variables: '{}' };

        expect(
            withField(text, schema, { operation: 'query', path: pathOf('version') }, true),
        ).toEqual({
            ok: false,
            reason: 'syntax',
            at: { line: 1, column: 8 },
        });
    });

    it.each(['gone', 'hero/on:Droid', ''])(
        'refuses the path %j the schema has no field at',
        (path) => {
            const text = { query: 'query {', variables: '{}' };

            expect(
                withField(text, schema, { operation: 'query', path: pathOf(path) }, true),
            ).toEqual({
                ok: false,
                reason: 'unknown-path',
            });
        },
    );
});
