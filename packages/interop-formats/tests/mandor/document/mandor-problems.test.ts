import { describe, expect, it } from 'vitest';

import {
    mandorProblems,
    problemLine,
    syntaxProblems,
} from '../../../src/mandor/document/mandor-problems.js';

/** A problem the validator found at the end of a path, as zod hands it over. */
function at(...path: (number | string)[]): { path: (number | string)[]; message: string } {
    return { path, message: 'wrong' };
}

describe('mandorProblems', () => {
    it('puts the problem of a wrong value on the value, from line 1 and column 1', () => {
        const text = ['mandor: workspace', 'formatVersion: "1"', 'app: sync', ''].join('\n');

        expect(mandorProblems(text, [at('formatVersion')])).toEqual([
            { path: 'formatVersion', message: 'wrong', line: 2, column: 16 },
        ]);
    });

    it('puts the problem of a key that is missing on the nearest parent that exists', () => {
        const text = ['workspace:', '    auth:', '        type: basic', ''].join('\n');

        expect(mandorProblems(text, [at('workspace', 'name')])).toEqual([
            { path: 'workspace.name', message: 'wrong', line: 2, column: 5 },
        ]);
        expect(
            mandorProblems(text, [at('workspace', 'auth', 'password', 'value')])[0],
        ).toMatchObject({
            line: 3,
            column: 9,
        });
    });

    it('finds a value inside a list by its place in it', () => {
        const text = [
            'collections:',
            '    - name: Uno',
            '    - name: Dos',
            '      items:',
            '          - kind: note',
            '',
        ].join('\n');

        expect(mandorProblems(text, [at('collections', 1, 'items', 0, 'kind')])).toEqual([
            { path: 'collections.1.items.0.kind', message: 'wrong', line: 5, column: 19 },
        ]);
        expect(mandorProblems(text, [at('collections', 0, 'name')])[0]).toMatchObject({
            line: 2,
            column: 13,
        });
    });

    it('starts a block of several lines where its text starts, and a list written in a line where it opens', () => {
        const text = [
            'body:',
            '    text: |',
            '        first',
            '        second',
            'tags: [a, b]',
            '',
        ].join('\n');

        expect(mandorProblems(text, [at('body', 'text'), at('tags', 1)])).toEqual([
            { path: 'body.text', message: 'wrong', line: 2, column: 11 },
            { path: 'tags.1', message: 'wrong', line: 5, column: 11 },
        ]);
    });

    it('counts the lines and the columns as they are with comments among them', () => {
        const text = [
            '# who made it',
            'mandor: workspace # kind',
            '',
            '# the version',
            'formatVersion: 3 # next',
            '',
        ].join('\n');

        expect(mandorProblems(text, [at('formatVersion')])).toEqual([
            { path: 'formatVersion', message: 'wrong', line: 5, column: 16 },
        ]);
    });

    it('counts a line break of two characters as one line', () => {
        const text = ['mandor: workspace', 'app: sync', 'workspace:', '    name: 5', ''].join(
            '\r\n',
        );

        expect(mandorProblems(text, [at('workspace', 'name')])).toEqual([
            { path: 'workspace.name', message: 'wrong', line: 4, column: 11 },
        ]);
    });

    it('does not count the mark some editors put before the text as a column', () => {
        expect(mandorProblems('\uFEFFapp: 5\n', [at('app')])[0]).toMatchObject({
            line: 1,
            column: 6,
        });
    });

    it('puts the problem of the file itself on its first line, with no path', () => {
        expect(mandorProblems('app: sync\n', [{ path: [], message: 'wrong' }])).toEqual([
            { path: '', message: 'wrong', line: 1, column: 1 },
        ]);
        expect(mandorProblems('', [{ path: [], message: 'wrong' }])[0]).toMatchObject({
            line: 1,
            column: 1,
        });
    });

    it('reads a file written as JSON, which is a file of this format too', () => {
        const text = '{\n  "app": "sync",\n  "formatVersion": 3\n}\n';

        expect(mandorProblems(text, [at('formatVersion')])).toEqual([
            { path: 'formatVersion', message: 'wrong', line: 3, column: 20 },
        ]);
    });

    it('points at the key and not at the value when the problem is the key itself', () => {
        const text = [
            'workspace:',
            '    name: A',
            '    owner:',
            '        who: nobody',
            'extra: 1',
            '"quoted": 2',
            '',
        ].join('\n');
        const key = (
            ...path: (number | string)[]
        ): { path: (number | string)[]; message: string; atKey: true } => ({
            path,
            message: 'unknown',
            atKey: true,
        });

        expect(
            mandorProblems(text, [key('workspace', 'owner'), key('extra'), key('quoted')]).map(
                ({ line, column }) => [line, column],
            ),
        ).toEqual([
            [3, 5],
            [5, 1],
            [6, 1],
        ]);
        // The same place asked as a value is where its block starts, one line below its key.
        expect(mandorProblems(text, [at('workspace', 'owner')])[0]).toMatchObject({
            line: 4,
            column: 9,
        });
    });

    it('falls back to the nearest parent when the key is not in the text, or its holder is not a map', () => {
        const text = 'list:\n    - a\n';

        expect(
            mandorProblems(text, [
                { path: ['list', 0, 'x'], message: 'unknown', atKey: true },
                { path: ['missing', 'deeper'], message: 'unknown', atKey: true },
                { path: ['list', 'x'], message: 'unknown', atKey: true },
            ]).map(({ line, column }) => [line, column]),
        ).toEqual([
            [2, 7],
            [1, 1],
            [2, 5],
        ]);
    });

    it('keeps the order and the message of every problem, and names a key that is not text', () => {
        const text = 'a: 1\nb: 2\n';
        const found = mandorProblems(text, [
            { path: ['b'], message: 'second' },
            { path: ['a', Symbol('k')], message: 'first' },
        ]);

        expect(found.map(({ message, line }) => [message, line])).toEqual([
            ['second', 2],
            ['first', 1],
        ]);
        expect(found[1]?.path).toBe('a.Symbol(k)');
    });
});

describe('problemLine', () => {
    it('says where, which field and what, in one line', () => {
        expect(
            problemLine({
                path: 'collections.0.items.2.body.method',
                message: 'bad',
                line: 12,
                column: 5,
            }),
        ).toBe('line 12, column 5: collections.0.items.2.body.method: bad');
    });

    it('leaves out the field when the problem is of the whole file', () => {
        expect(problemLine({ path: '', message: 'bad', line: 1, column: 1 })).toBe(
            'line 1, column 1: bad',
        );
    });
});

describe('syntaxProblems', () => {
    it('finds nothing in a text that reads as YAML, a workspace or not', () => {
        expect(syntaxProblems('openapi: 3.1.0\n')).toEqual([]);
        expect(syntaxProblems('')).toEqual([]);
    });

    it('puts the first mistake at the line and column the parser found it, past the mark of an editor', () => {
        expect(syntaxProblems('\uFEFF{"mandor": "workspace",,}')).toEqual([
            {
                path: '',
                message: 'The file is not valid YAML: Unexpected , in flow map',
                line: 1,
                column: 24,
            },
        ]);
    });

    it('tells one mistake, the first, when the parser finds several', () => {
        expect(syntaxProblems('a: b\n  c: d\n')).toHaveLength(1);
    });
});
