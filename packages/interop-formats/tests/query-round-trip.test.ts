import type { InteropCodec, InteropFile, InteropRead, WorkspaceData } from '@mandor/interop-core';
import { describe, expect, it } from 'vitest';

import { brunoCodec } from '../src/bruno/bruno-codec.js';
import { insomniaCodec } from '../src/insomnia/insomnia-codec.js';
import { postmanCodec } from '../src/postman/postman-codec.js';

function lineOf(key: string, value: string) {
    return { key, value, enabled: true };
}

/** Each value would be another one, or another row, if a format spelled it its own way. */
const ROWS = [
    lineOf('escape', 'a%20b'),
    lineOf('marks', 'a&b#c=d'),
    lineOf('percent', '100%'),
    lineOf('plus', '%2B'),
    lineOf('space', 'a b'),
    lineOf('variable', 'ana {{last}}'),
];

type Settings = { encodeUrl?: boolean };

function workspaceOf(query: ReturnType<typeof lineOf>[], settings: Settings = {}): WorkspaceData {
    const body = { method: 'GET', url: 'https://h.test/x', query, settings };

    return {
        name: 'Tienda',
        connections: [],
        environments: [],
        globals: [],
        docs: [],
        collections: [
            {
                name: 'Tienda',
                settings: { variables: [], headers: [] },
                folders: [],
                items: [{ kind: 'request', name: 'buscar', tags: [], body }],
            },
        ],
    };
}

function filesOf(
    codec: InteropCodec,
    query: ReturnType<typeof lineOf>[],
    settings: Settings = {},
): InteropFile[] {
    return codec
        .documentsOf(workspaceOf(query, settings))
        .map((file) => ({ path: file.path, text: codec.textOf(file.document) }));
}

async function itemAfter(codec: InteropCodec, query = ROWS, settings: Settings = {}) {
    const read: InteropRead = await codec.read(filesOf(codec, query, settings), 'workspace');

    return read.resources.find((resource) => resource.place === 'item');
}

async function queryAfter(codec: InteropCodec, query = ROWS): Promise<unknown> {
    return (await itemAfter(codec, query))?.fields['query'];
}

function textOfFiles(files: readonly InteropFile[]): string {
    return files.map((file) => file.text).join('\n');
}

/** The url as Mandor sends it, with the placeholder still to be filled. */
const SENT =
    'https://h.test/x?escape=a%20b&marks=a%26b%23c=d&percent=100%25&plus=%2B' +
    '&space=a%20b&variable=ana%20{{last}}';

describe('the query of a request through the files of another client', () => {
    it.each([
        ['Bruno', brunoCodec],
        ['Postman', postmanCodec],
        ['Insomnia', insomniaCodec],
    ])('comes back from %s with the same rows, no more and no fewer', async (_name, codec) => {
        expect(await queryAfter(codec)).toMatchObject(ROWS);
        expect(await queryAfter(codec)).toHaveLength(ROWS.length);
    });

    it.each([
        ['Bruno', brunoCodec],
        ['Postman', postmanCodec],
    ])('writes into the url of %s what Mandor sends', (_name, codec) => {
        expect(textOfFiles(filesOf(codec, ROWS))).toContain(SENT);
    });

    it('comes back from Insomnia with a `+` as the space it means', async () => {
        expect(await queryAfter(insomniaCodec, [lineOf('q', 'a+b')])).toMatchObject([
            lineOf('q', 'a%20b'),
        ]);
    });
});

/** Rows that encoding off sends as they are, but for the space, which no request can hold. */
const TYPED = [lineOf('q', 'a;b[1]'), lineOf('s', 'x y {{last}}')];

const OFF = { encodeUrl: false };

describe('a request with url encoding off through the files of another client', () => {
    it.each([
        ['Bruno', brunoCodec],
        ['Postman', postmanCodec],
        ['Insomnia', insomniaCodec],
    ])('comes back from %s with encoding off and no note about it', async (_name, codec) => {
        const item = await itemAfter(codec, TYPED, OFF);

        expect(item?.fields['settings']).toEqual(OFF);
        expect(item?.fields['query']).toMatchObject(TYPED);
        expect(item?.degradations).toEqual([]);
    });

    it.each([
        ['Bruno', brunoCodec],
        ['Postman', postmanCodec],
    ])('writes into the url of %s the rows as typed', (_name, codec) => {
        expect(textOfFiles(filesOf(codec, TYPED, OFF))).toContain(
            'https://h.test/x?q=a;b[1]&s=x%20y%20{{last}}',
        );
    });
});
