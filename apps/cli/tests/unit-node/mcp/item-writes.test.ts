import { readFile } from 'node:fs/promises';

import { contentHashOf, itemFile, readItem } from '@mandor/store-fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { assertKind, createItem, updateItem } from '../../../src/mcp/item-writes.js';
import type { McpContext } from '../../../src/mcp/mcp-context.js';
import { type CliFixture, seedOrders, startCliFixture, WORKSPACE } from '../support/cli-fixture.js';
import { NOTHING } from '../support/mcp-session.js';
import { testIo } from '../support/test-io.js';

let fixture: CliFixture;
let context: McpContext;

beforeEach(async () => {
    fixture = await startCliFixture();
    context = {
        io: testIo(['mcp'], { appData: fixture.appData }).io,
        repos: [],
        origin: null,
        allow: NOTHING,
        ended: new AbortController().signal,
    };
    await seedOrders(fixture);
});

afterEach(async () => {
    await fixture.stop();
});

const NOTE = { kind: 'note', name: 'Note', tags: [], body: {} };

describe('writing the items of a collection', () => {
    /** The hash answered is the one the next edit hands back: the file as it was written. */
    it('makes an item under a folder and answers its id and the hash of its file', async () => {
        const made = await createItem(context, {
            app: 'request',
            parent: 'payments/orders',
            item: { ...NOTE, kind: 'request', name: 'Refund', body: { method: 'POST' } },
        });
        const path = made.id.replace(`${WORKSPACE}/`, '');

        expect(made.hash).toBe(
            contentHashOf(await readFile(itemFile(fixture.root, WORKSPACE, path), 'utf8')),
        );
        expect(await readItem(fixture.root, WORKSPACE, path)).toMatchObject({ name: 'Refund' });
    });

    it('edits an item from the hash of what was read', async () => {
        const file = itemFile(fixture.root, WORKSPACE, 'orders/list');
        const edited = await updateItem(context, {
            app: 'request',
            id: 'payments/orders/list',
            expectedHash: contentHashOf(await readFile(file, 'utf8')),
            change: (item) => ({ ...item, name: 'All' }),
        });

        expect(edited).toMatchObject({ id: 'payments/orders/list', name: 'All' });
        expect(edited.hash).toBe(contentHashOf(await readFile(file, 'utf8')));
    });

    it('lets an item of the kind the tool writes through, and refuses any other', () => {
        expect(() => {
            assertKind({ ...NOTE, kind: 'request' }, 'request', 'payments/orders/x');
        }).not.toThrow();
        expect(() => {
            assertKind(NOTE, 'request', 'payments/orders/note');
        }).toThrow('"payments/orders/note" is a note, not a request.');
    });
});
