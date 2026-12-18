import { rm } from 'node:fs/promises';

import * as fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { HttpSend } from '@mandor/schema';
import { jsonOfPairs, nestingOfPairs, pairsOfJson, type JsonPair } from '@mandor/validate';

import { requestBodyBytes } from '../../src/request/request-body-bytes.js';
import { resolveRequest, type WireRequest } from '../../src/request/resolve-request.js';
import { FUZZ } from '../../../validate/tests/support/fuzz.js';
import { direct, placeOf, repoWithEnvironment, sendInput } from './support/resolve-fixture.js';

/**
 * G9: the rows a person writes, or the text of the JSON view reads into rows, are what a server
 * receives: the pairs of the query of the url, and the pairs of an urlencoded body, in the order
 * of the rows, with the ones that are off and the ones with no key left out. Nothing a row says
 * is lost, reordered or invented on the way from the table to the wire.
 */
let root: string;

beforeAll(async () => {
    root = await repoWithEnvironment();
});

afterAll(async () => {
    await rm(root, { recursive: true, force: true });
});

/** What a key or a value is made of in the cases that matter: the characters a url splits on. */
const TEXTS = [
    '',
    'a',
    'b',
    'page',
    'a[b]',
    'a[0][b]',
    'a.b',
    'a b',
    ' a',
    'ñandú',
    '😀',
    '"',
    '\\',
    'a=b',
    'a&b',
    'a;b',
    'a#b',
    'a?b',
    'a/b',
    'a:b@c',
    'a,b',
    '[x]',
    '|',
    '^',
    "'",
    '`',
    '0123',
    '1e5',
    'a\nb',
    '\t',
] as const;

/** Texts a url carries as they were written: an escape and a plus. A row says them to a server. */
const WRITTEN_IN_A_URL = /[%+]/u;

/** A loose substitute has no place in a url: it is not a text a row of the table sends. */
const SUBSTITUTE = '{{';

function textOf(table: readonly string[]): fc.Arbitrary<string> {
    return fc.oneof(
        { arbitrary: fc.constantFrom(...table), weight: 8 },
        { arbitrary: fc.string({ maxLength: 6, unit: 'grapheme' }), weight: 2 },
    );
}

function lineOf(text: fc.Arbitrary<string>): fc.Arbitrary<JsonPair> {
    return fc.record({
        description: fc.constantFrom('', '', 'nota'),
        enabled: fc.boolean(),
        key: text,
        value: text,
    });
}

/** A table of rows: a few, and often the same key twice, which is where the lists are. */
function tableOf(text: fc.Arbitrary<string>): fc.Arbitrary<JsonPair[]> {
    return fc
        .array(fc.tuple(lineOf(text), fc.boolean()), { maxLength: 8 })
        .map((rows) =>
            rows.flatMap(([row, repeats]) => (repeats ? [row, { ...row, value: 'y' }] : [row])),
        );
}

/** The rows of a query: the texts a url keeps as written (`%XX`, `+`) are not among them. */
const queryTable = tableOf(
    textOf(TEXTS).filter((text) => !WRITTEN_IN_A_URL.test(text) && !text.includes(SUBSTITUTE)),
);

/** The rows of a body: any text at all, since the form is written whole. */
const bodyTable = tableOf(
    textOf([...TEXTS, '%', '+', '%41', 'a+b', '100%']).filter((text) => !text.includes(SUBSTITUTE)),
);

/** The rows as a person leaves them: switched on and keyed. */
function sentRows(rows: readonly JsonPair[]): string[][] {
    return rows.filter((row) => row.enabled && row.key !== '').map((row) => [row.key, row.value]);
}

/** The rows after the text of the JSON view has said them and been read again. */
function throughTheText(rows: readonly JsonPair[]): JsonPair[] {
    const nesting = nestingOfPairs(rows);
    const text = jsonOfPairs(rows, { indent: '    ', nesting });
    const reading = pairsOfJson(text, nesting);

    if (reading === null) {
        throw new Error(`the text of the rows does not read: ${text}`);
    }

    return reading.pairs;
}

const WAYS: readonly [string, (rows: JsonPair[]) => readonly JsonPair[]][] = [
    ['as the table holds them', (rows) => rows],
    ['after the text of the JSON view', throughTheText],
];

async function resolved(request: Partial<HttpSend>): Promise<WireRequest> {
    const result = await resolveRequest(
        placeOf(root),
        sendInput({ method: 'POST', ...request }),
        direct(),
    );

    if (!result.ok) {
        throw new Error(`the request did not resolve: ${result.error.message}`);
    }

    return result.value;
}

function pairsOf(search: URLSearchParams): string[][] {
    return [...search].map((pair) => [...pair]);
}

describe.each(WAYS)('G9: the rows of the params, %s', (_way, through) => {
    it('are the pairs the query of the url says, and nothing else', async () => {
        await fc.assert(
            fc.property(queryTable, async (table) => {
                const rows = through(table);
                const wire = await resolved({ url: 'http://a.test/p', query: [...rows] });

                expect(pairsOf(new URL(wire.url).searchParams)).toEqual(sentRows(table));
            }),
            FUZZ,
        );
    });

    it('come after the query the url already carried, which is left as it was', async () => {
        await fc.assert(
            fc.property(queryTable, async (table) => {
                const rows = through(table);
                const wire = await resolved({ url: 'http://a.test/p?x=1&y=2', query: [...rows] });

                expect(pairsOf(new URL(wire.url).searchParams)).toEqual([
                    ['x', '1'],
                    ['y', '2'],
                    ...sentRows(table),
                ]);
            }),
            FUZZ,
        );
    });
});

describe.each(WAYS)('G9: the fields of an urlencoded body, %s', (_way, through) => {
    it('are the pairs the form the server reads says, in order', async () => {
        await fc.assert(
            fc.property(bodyTable, async (table) => {
                const rows = through(table);
                const wire = await resolved({
                    url: 'http://a.test/p',
                    body: { type: 'urlencoded', fields: [...rows] },
                });
                const bytes = await requestBodyBytes(root, wire.body, wire.headers);
                const form = new TextDecoder().decode(bytes.bytes);

                expect(pairsOf(new URLSearchParams(form))).toEqual(sentRows(table));
            }),
            FUZZ,
        );
    });
});
