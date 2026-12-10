import { describe, expect, it } from 'vitest';

import type { BuilderText } from '../../src/builder/builder-document.js';
import { withField } from '../../src/builder/with-field.js';
import type { OperationKind } from '../../src/tree/field-path.js';
import { lines, pathOf, textOf } from '../support/builder-text.js';
import { sagaSchema } from '../support/saga-schema.js';

const schema = sagaSchema();

function unmark(
    query: string,
    path: string,
    operationName?: string,
    operation: OperationKind = 'query',
): BuilderText {
    const text = { query, variables: '{"keep": true}', operationName };

    return textOf(withField(text, schema, { operation, path: pathOf(path) }, false));
}

describe('unmarking a field', () => {
    it('takes out the lines the field had to itself, and leaves the variables', () => {
        expect(
            unmark(lines('query Q {', '  hero {', '    name', '    id', '  }', '}'), 'hero/name'),
        ).toEqual({
            query: lines('query Q {', '  hero {', '    id', '  }', '}'),
            variables: '{"keep": true}',
            operationName: undefined,
        });
    });

    it('takes out every selection of the field, aliases included', () => {
        const query = lines(
            'query Q {',
            '  hero {',
            '    name',
            '    n: name',
            '    id',
            '  }',
            '}',
        );

        expect(unmark(query, 'hero/name', 'Q')).toEqual({
            query: lines('query Q {', '  hero {', '    id', '  }', '}'),
            variables: '{"keep": true}',
            operationName: 'Q',
        });
    });

    it('takes out the sets it leaves empty, upward', () => {
        expect(
            unmark(lines('query Q {', '  version', '  hero {', '    name', '  }', '}'), 'hero/name')
                .query,
        ).toBe(lines('query Q {', '  version', '}'));
    });

    it('takes out an inline fragment it leaves empty', () => {
        const query = lines(
            'query Q {',
            '  hero {',
            '    id',
            '    ... on Droid {',
            '      primaryFunction',
            '    }',
            '  }',
            '}',
        );

        expect(unmark(query, 'hero/on:Droid/primaryFunction').query).toBe(
            lines('query Q {', '  hero {', '    id', '  }', '}'),
        );
    });

    it('takes out an operation it leaves empty, with the blank before it, and chooses none', () => {
        const query = lines(
            'query A {',
            '  version',
            '}',
            '',
            'query B {',
            '  hero {',
            '    name',
            '  }',
            '}',
            '',
        );

        expect(unmark(query, 'hero/name', 'B')).toEqual({
            query: lines('query A {', '  version', '}', ''),
            variables: '{"keep": true}',
            operationName: undefined,
        });
    });

    it('takes out the only operation with the blank after it', () => {
        expect(unmark(lines('query Q {', '  version', '}', ''), 'version').query).toBe('');
    });

    it.each([
        ['hero/name', '{ hero { id } }'],
        ['hero/id', '{ hero { name } }'],
    ])('cuts %s on one line with the blank on the side no brace closes', (path, left) => {
        expect(unmark('{ hero { name id } }', path).query).toBe(left);
    });

    it('keeps a comment that shares the line of the field', () => {
        expect(
            unmark(lines('query Q {', '  version # v', '  hero { name }', '}'), 'version').query,
        ).toBe(lines('query Q {', '  # v', '  hero { name }', '}'));
    });
});

describe('the variables an unmarked field used', () => {
    it('drops a definition nothing else uses, with its parentheses when it was the last', () => {
        const query = lines(
            'query Q($e: Episode) {',
            '  hero(episode: $e) {',
            '    name',
            '  }',
            '  version',
            '}',
        );

        expect(unmark(query, 'hero').query).toBe(lines('query Q {', '  version', '}'));
    });

    it('drops only the definitions the removed field alone used', () => {
        const query = lines(
            'query Q($id: ID!, $e: Episode) {',
            '  droid(id: $id) {',
            '    name',
            '  }',
            '  hero(episode: $e) {',
            '    id',
            '  }',
            '}',
        );

        expect(unmark(query, 'droid').query).toBe(
            lines('query Q($e: Episode) {', '  hero(episode: $e) {', '    id', '  }', '}'),
        );
    });
});

describe('what unmarking leaves alone', () => {
    it('does not enter named fragments', () => {
        const query = lines(
            'query Q {',
            '  ...F',
            '  version',
            '}',
            'fragment F on Query { version }',
        );

        expect(unmark(query, 'version').query).toBe(
            lines('query Q {', '  ...F', '}', 'fragment F on Query { version }'),
        );
    });

    it('leaves the query as it was when the operation in course does something else', () => {
        const query = lines('query Q {', '  version', '}');

        expect(unmark(query, 'rate/stars', 'Q', 'mutation')).toEqual({
            query,
            variables: '{"keep": true}',
            operationName: 'Q',
        });
    });

    it('leaves the query as it was when no operation is in course', () => {
        const query = lines('query A {', '  version', '}', 'query B {', '  version', '}');

        expect(unmark(query, 'version').query).toBe(query);
    });

    it('leaves the query as it was when the field is not in it', () => {
        const query = lines('query Q {', '  version', '}');

        expect(unmark(query, 'hero/name').query).toBe(query);
    });
});
