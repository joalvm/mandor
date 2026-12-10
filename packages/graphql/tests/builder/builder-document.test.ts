import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';

import { editedText, parseQuery, syntaxFailureOf } from '../../src/builder/builder-document.js';

describe('reading the query the builder edits', () => {
    it.each(['', '  \n', '# only a note\n'])(
        'reads %j as a document without definitions',
        (query) => {
            expect(parseQuery(query)).toEqual({
                ok: true,
                document: { kind: 'Document', definitions: [] },
            });
        },
    );

    it('points at the first error of a query that does not parse', () => {
        expect(parseQuery('{\n  hero(')).toEqual({
            ok: false,
            reason: 'syntax',
            at: { line: 2, column: 8 },
        });
    });

    it('points at the error of a query the lexer cannot read', () => {
        expect(parseQuery('"open')).toEqual({
            ok: false,
            reason: 'syntax',
            at: { line: 1, column: 6 },
        });
    });

    it('points at the start when the error has no location', () => {
        const failure = { ok: false, reason: 'syntax', at: { line: 1, column: 1 } };

        expect(syntaxFailureOf(new Error('broken'))).toEqual(failure);
        expect(syntaxFailureOf(new GraphQLError('broken'))).toEqual(failure);
    });
});

describe('the answer to an edit', () => {
    const text = { query: 'abc', variables: '{"a": 1}', operationName: 'Old' };

    it('applies the edits and keeps the variables unless the edit says otherwise', () => {
        expect(editedText(text, [{ start: 0, end: 1, text: 'A' }], 'New')).toEqual({
            ok: true,
            text: { query: 'Abc', variables: '{"a": 1}', operationName: 'New' },
            variablesUntouched: false,
        });
    });

    it('carries the variables the edit gives and whether it left them', () => {
        expect(editedText(text, [], undefined, { variables: '[]', untouched: true })).toEqual({
            ok: true,
            text: { query: 'abc', variables: '[]', operationName: undefined },
            variablesUntouched: true,
        });
    });
});
