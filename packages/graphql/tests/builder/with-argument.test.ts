import { describe, expect, it } from 'vitest';

import type { BuilderResult } from '../../src/builder/builder-document.js';
import { withArgument } from '../../src/builder/with-argument.js';
import type { OperationKind } from '../../src/tree/field-path.js';
import { lines, pathOf } from '../support/builder-text.js';
import { sagaSchema } from '../support/saga-schema.js';

const schema = sagaSchema();

type Click = { query: string; field: string; argument: string; variables?: string };

function mark(click: Click, operation: OperationKind = 'query'): BuilderResult {
    const text = { query: click.query, variables: click.variables ?? '{}' };
    const target = { operation, path: pathOf(click.field), argument: click.argument };

    return withArgument(text, schema, target, true);
}

const VERSION_ONLY = lines('query Q {', '  version', '}');

describe('marking an argument', () => {
    it('selects the field with the argument bound to a variable defined in the operation', () => {
        expect(mark({ query: VERSION_ONLY, field: 'hero', argument: 'episode' })).toEqual({
            ok: true,
            text: {
                query: lines(
                    'query Q($episode: Episode) {',
                    '  version',
                    '  hero(episode: $episode) {',
                    '    __typename',
                    '  }',
                    '}',
                ),
                variables: lines('{', '  "episode": "NEWHOPE"', '}'),
                operationName: 'Q',
            },
            variablesUntouched: false,
        });
    });

    it('adds the argument to the field already selected', () => {
        const query = lines('query Q {', '  hero {', '    name', '  }', '}');

        expect(mark({ query, field: 'hero', argument: 'episode' })).toMatchObject({
            text: {
                query: lines(
                    'query Q($episode: Episode) {',
                    '  hero(episode: $episode) {',
                    '    name',
                    '  }',
                    '}',
                ),
            },
        });
    });

    it('adds the argument and its definition after the ones already written', () => {
        const query = lines(
            'query Q($text: String!) {',
            '  search(text: $text) {',
            '    __typename',
            '  }',
            '}',
        );
        const variables = lines('{', '  "text": "x"', '}');

        expect(mark({ query, field: 'search', argument: 'first', variables })).toMatchObject({
            text: {
                query: lines(
                    'query Q($text: String!, $first: Int) {',
                    '  search(text: $text, first: $first) {',
                    '    __typename',
                    '  }',
                    '}',
                ),
                variables: lines('{', '  "text": "x",', '  "first": 0', '}'),
            },
        });
    });

    it('leaves a field that already has the argument as it was', () => {
        const query = lines('query Q {', '  hero(episode: JEDI) {', '    name', '  }', '}');

        expect(mark({ query, field: 'hero', argument: 'episode' })).toEqual({
            ok: true,
            text: { query, variables: '{}', operationName: 'Q' },
            variablesUntouched: false,
        });
    });

    it('reuses a variable the operation defines with the same type', () => {
        const query = lines('query Q($episode: Episode) {', '  version', '}');

        expect(mark({ query, field: 'hero', argument: 'episode' })).toMatchObject({
            text: {
                query: lines(
                    'query Q($episode: Episode) {',
                    '  version',
                    '  hero(episode: $episode) {',
                    '    __typename',
                    '  }',
                    '}',
                ),
            },
        });
    });

    it('numbers the variable when its name is taken by another type', () => {
        const query = lines('query Q($episode: String) {', '  version', '}');

        expect(mark({ query, field: 'hero', argument: 'episode' })).toMatchObject({
            text: {
                query: lines(
                    'query Q($episode: String, $episode2: Episode) {',
                    '  version',
                    '  hero(episode: $episode2) {',
                    '    __typename',
                    '  }',
                    '}',
                ),
                variables: lines('{', '  "episode2": "NEWHOPE"', '}'),
            },
        });
    });

    it('defines the variable in the header of a new operation, and fills blank variables', () => {
        expect(
            mark({ query: '', field: 'rate', argument: 'id', variables: '' }, 'mutation'),
        ).toEqual({
            ok: true,
            text: {
                query: lines(
                    'mutation Mutation1($id: ID!) {',
                    '  rate(id: $id) {',
                    '    __typename',
                    '  }',
                    '}',
                ),
                variables: lines('{', '  "id": ""', '}'),
                operationName: 'Mutation1',
            },
            variablesUntouched: false,
        });
    });

    it.each([lines('{', '  version', '}'), lines('query {', '  version', '}')])(
        'turns the anonymous %j into a query with parentheses',
        (query) => {
            expect(mark({ query, field: 'hero', argument: 'episode' })).toMatchObject({
                text: {
                    query: lines(
                        'query ($episode: Episode) {',
                        '  version',
                        '  hero(episode: $episode) {',
                        '    __typename',
                        '  }',
                        '}',
                    ),
                },
            });
        },
    );
});

describe('the variables of a marked argument', () => {
    it('keeps the indentation the variables use and fills an input with an empty object', () => {
        const variables = lines('{', '\t"a": 1', '}');

        expect(
            mark({ query: VERSION_ONLY, field: 'search', argument: 'filter', variables }),
        ).toMatchObject({
            text: { variables: lines('{', '\t"a": 1,', '\t"filter": {}', '}') },
            variablesUntouched: false,
        });
    });

    it('leaves a value the user already gave', () => {
        const variables = '{"episode": "JEDI"}';

        expect(
            mark({ query: VERSION_ONLY, field: 'hero', argument: 'episode', variables }),
        ).toMatchObject({
            text: { variables },
            variablesUntouched: false,
        });
    });

    it.each(['[1]', '{"a": {{token}}}'])(
        'leaves %j, which is no JSON object, and says so',
        (variables) => {
            expect(
                mark({ query: VERSION_ONLY, field: 'hero', argument: 'episode', variables }),
            ).toMatchObject({
                text: { variables },
                variablesUntouched: true,
            });
        },
    );
});

describe('an argument the builder cannot mark', () => {
    it.each([
        ['hero', 'gone'],
        ['gone', 'episode'],
    ])('refuses the field %j with the argument %j', (field, argument) => {
        expect(mark({ query: VERSION_ONLY, field, argument })).toEqual({
            ok: false,
            reason: 'unknown-path',
        });
    });

    it('refuses a query that does not parse', () => {
        expect(mark({ query: 'query {', field: 'hero', argument: 'episode' })).toEqual({
            ok: false,
            reason: 'syntax',
            at: { line: 1, column: 8 },
        });
    });
});
