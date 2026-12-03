import { initRepo } from '@mandor/git';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { type CliFixture, seedOrders, startCliFixture } from '../support/cli-fixture.js';
import { lastCommit, type McpSession, startMcpSession } from '../support/mcp-session.js';

const CREATED = z.object({ id: z.string(), committed: z.boolean() });

let fixture: CliFixture;
let session: McpSession;

beforeEach(async () => {
    fixture = await startCliFixture();
    session = await startMcpSession(fixture.appData);
    await seedOrders(fixture);
    await initRepo(fixture.root);
});

afterEach(async () => {
    await session.close();
    await fixture.stop();
});

describe('making and taking away the groups items live in', () => {
    it('makes a collection and a folder in it, each saved as the app saves it', async () => {
        const collection = await session.json(
            'create_collection',
            { workspace: 'Payments', name: 'Refunds' },
            CREATED,
        );

        expect(lastCommit(fixture.root)).toBe('create folder Refunds');

        const folder = await session.json(
            'create_folder',
            { parent: collection.id, name: 'Partial' },
            CREATED,
        );
        const tree = (await session.call('list_items', { under: collection.id })).text;

        expect(folder).toMatchObject({ committed: true });
        expect(folder.id.startsWith(`${collection.id}/`)).toBe(true);
        expect(tree).toContain('"name":"Partial"');
        expect(lastCommit(fixture.root)).toBe('create folder Partial');
    });

    it('deletes a folder that holds nothing', async () => {
        const { id } = await session.json(
            'create_folder',
            { parent: 'payments/orders', name: 'Old' },
            CREATED,
        );

        expect((await session.call('delete_folder', { id })).isError).toBe(false);
        expect((await session.call('list_items', { workspace: 'Payments' })).text).not.toContain(
            '"name":"Old"',
        );
        expect(lastCommit(fixture.root)).toBe('delete folder Old');
    });

    /** What goes is told one by one, each with its hash: a folder never takes items with it. */
    it('refuses a folder that still holds items, and keeps them', async () => {
        const answer = await session.call('delete_folder', { id: 'payments/orders' });

        expect(answer.isError).toBe(true);
        expect(answer.text).toContain('holds 2 things');
        expect((await session.call('list_items', { workspace: 'Payments' })).text).toContain(
            'payments/orders/create',
        );
    });

    it('refuses an item where a folder is asked for', async () => {
        const answer = await session.call('delete_folder', { id: 'payments/orders/create' });

        expect(answer.isError).toBe(true);
        expect(answer.text).toContain('no collection or folder');
    });
});
