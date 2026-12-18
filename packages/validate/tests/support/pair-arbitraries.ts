import * as fc from 'fast-check';

import type { JsonPair, PairNesting, WrittenPair } from '../../src/pairs-json/json-pair.js';

/** The three ways a table shows an object under a key. */
export const NESTINGS: readonly PairNesting[] = ['brackets', 'dots', 'json'];

/** What a key is made of in the cases that matter: brackets, dots, positions, templates, empties and the names that break things. */
const KEYS = [
    'a',
    'b',
    'page',
    'a[b]',
    'a[c]',
    'a[b][c]',
    'a[b][]',
    'a[b][c][]',
    'a[0][]',
    'a[1][]',
    'a[0][0]',
    'a[0][0][]',
    'a[b[]]',
    'a[b][][]',
    'a[][]',
    'tag[]',
    'a[0][b]',
    'a[0][c]',
    'a[1][b]',
    'a[2][b]',
    'a[0]',
    'a[1]',
    'a[]',
    'a[',
    'a]',
    'a[b',
    'a.b',
    'a.b.c',
    'a.0.b',
    'a.1.b',
    '{{a.b}}',
    '{{a}}[b]',
    'a[{{b}}]',
    '{{',
    '',
    '__proto__',
    '__proto__[x]',
    'constructor',
    '"',
    '\\',
    'a b',
    ' a',
    'ñandú',
    '*/',
    '/*',
    '//',
    'a\nb',
    '\u2028',
    '0',
    '00',
    '[0]',
    'a[00][b]',
] as const;

/** What a value is in the cases that matter: numbers as written, words, objects, lists and the text that only looks like them. */
const VALUES = [
    '',
    '1',
    '0',
    '-0',
    '1.0',
    '1e5',
    '1E+5',
    '12345678901234567890',
    '0123',
    '01',
    '1.',
    ' 1',
    'true',
    'false',
    'True',
    'null',
    'x',
    ' x ',
    '{{x}}',
    '{{a.b}}',
    'a{{x}}b',
    '{{x',
    'x}}',
    '"',
    '\\',
    '"\\\n\r\t',
    '\u2028\u2029',
    '\ud800',
    '*/',
    '//',
    '/*',
    '{}',
    '[]',
    '{"b":1}',
    '{"b": 1}',
    '{"b":{"c":1}}',
    '[1,2]',
    '[{"b":1},2]',
    '[[1]]',
    '[{}]',
    '{"b":1',
    '{"a":{{x}}}',
    '{"a":"{{x}}"}',
    '{"a":"\u2028"}',
] as const;

const DESCRIPTIONS = [
    '',
    '',
    '',
    'nota',
    ' nota ',
    'uno\ndos',
    'uno\n\ndos',
    'uno\r\ndos',
    'uno\u2028dos',
    'x */ y',
    '*\\/',
    '*\\\\/',
    '*\\*/',
    '/* x',
    '// 2026',
    '"c": 3',
    '"c": 3,',
    '// "c": 3',
    '{',
    '}',
    '[',
    '1',
    ',',
    '\n',
    ' ',
    '  ',
] as const;

/** One of the texts of a table, and now and then any text at all. */
function textOf(table: readonly string[]): fc.Arbitrary<string> {
    return fc.oneof(
        { arbitrary: fc.constantFrom(...table), weight: 8 },
        { arbitrary: fc.string({ maxLength: 8, unit: 'binary' }), weight: 1 },
    );
}

/** The names of a path as a key, the way a style writes them. */
const PATH_STYLES: readonly ((head: string, names: readonly string[]) => string)[] = [
    (head, names) => head + names.map((name) => `[${name}]`).join(''),
    (head, names) => [head, ...names].join('.'),
    (head, names) => `${head}${names.map((name) => `[${name}]`).join('')}[]`,
];

/** A key: from the table of keys that matter, or any text, or a path of names joined the way a style nests. */
const keyArbitrary: fc.Arbitrary<string> = fc.oneof(
    { arbitrary: textOf(KEYS), weight: 6 },
    {
        arbitrary: fc
            .tuple(
                fc.constantFrom('a', 'b', 'c'),
                fc.array(fc.constantFrom('b', 'c', '0', '1', '2'), { maxLength: 3 }),
                fc.constantFrom(...PATH_STYLES),
            )
            .map(([head, names, join]) => join(head, names)),
        weight: 3,
    },
);

/** A value, as the table holds it. */
const valueArbitrary: fc.Arbitrary<string> = textOf(VALUES);

/** A description, mostly none. */
const descriptionArbitrary: fc.Arbitrary<string> = textOf(DESCRIPTIONS);

/** A row of the table the way the writer takes it, `quoted` included. */
const writtenPairArbitrary: fc.Arbitrary<WrittenPair> = fc.record({
    description: descriptionArbitrary,
    enabled: fc.boolean(),
    key: keyArbitrary,
    quoted: fc.constantFrom(undefined, undefined, true),
    value: valueArbitrary,
});

/** A table: a few rows, and often the same key twice in a row, which is where the lists are. */
export const tableArbitrary: fc.Arbitrary<WrittenPair[]> = fc
    .array(fc.tuple(writtenPairArbitrary, fc.boolean(), fc.boolean()), { maxLength: 8 })
    .map((rows) =>
        rows.flatMap(([row, repeats, enabled]) =>
            repeats ? [row, { ...row, enabled, value: 'y' }] : [row],
        ),
    );

/** What the reader gives back for a row: without `quoted`, and the breaks of the description as `\n`. */
export function expectedPair(pair: WrittenPair): JsonPair {
    return {
        description: pair.description.replace(/\r\n|\r|\u2028|\u2029/gu, '\n'),
        enabled: pair.enabled,
        key: pair.key,
        value: pair.value,
    };
}

/** The keys where a list, an object and a position meet: what the style brackets writes `[]` and a position for. */
const LIST_KEYS = [
    'tag',
    'tag[]',
    'u[r]',
    'u[r][]',
    'u[r][1][b]',
    'a[0][]',
    'a[1][]',
    'a[2][]',
    'a[0][b]',
    'a[1][b]',
    'a[0][0][]',
    'a[0][1][]',
    'a[0][0][b]',
    'a[0][0]',
    'a[0][1]',
    'a[0]',
    'a[1]',
    'a',
] as const;

/** One row for a list table: a key of the lists, a small value, on or off, and now and then a description. */
const listPairArbitrary: fc.Arbitrary<WrittenPair> = fc.record({
    description: fc.constantFrom('', '', '', 'nota'),
    enabled: fc.boolean(),
    key: fc.constantFrom(...LIST_KEYS),
    quoted: fc.constantFrom(undefined, undefined, true),
    value: fc.constantFrom('1', '2', 'x', ''),
});

/** A table of the keys of the lists, with the same row often twice in a row: where the lists, the positions and the objects meet. */
export const listTableArbitrary: fc.Arbitrary<WrittenPair[]> = fc
    .array(fc.tuple(listPairArbitrary, fc.integer({ max: 3, min: 1 })), { maxLength: 8 })
    .map((rows) =>
        rows.flatMap(([row, times]) =>
            Array.from({ length: times }, (_, index) => ({
                ...row,
                value: `${row.value}${String(index)}`,
            })),
        ),
    );
