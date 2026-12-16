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

function workspaceOf(query: ReturnType<typeof lineOf>[]): WorkspaceData {
    const body = { method: 'GET', url: 'https://h.test/x', query };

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

function filesOf(codec: InteropCodec, query: ReturnType<typeof lineOf>[]): InteropFile[] {
    return codec
        .documentsOf(workspaceOf(query))
        .map((file) => ({ path: file.path, text: codec.textOf(file.document) }));
}

async function queryAfter(codec: InteropCodec, query = ROWS): Promise<unknown> {
    const read: InteropRead = await codec.read(filesOf(codec, query), 'workspace');

    return read.resources.find((resource) => resource.place === 'item')?.fields['query'];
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
        const written = filesOf(codec, ROWS)
            .map((file) => file.text)
            .join('\n');

        expect(written).toContain(SENT);
    });

    it('comes back from Insomnia with a `+` as the space it means', async () => {
        expect(await queryAfter(insomniaCodec, [lineOf('q', 'a+b')])).toMatchObject([
            lineOf('q', 'a%20b'),
        ]);
    });
});
