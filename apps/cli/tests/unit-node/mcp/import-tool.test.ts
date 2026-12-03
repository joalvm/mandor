import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { initRepo } from '@mandor/git';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { type CliFixture, startCliFixture } from '../support/cli-fixture.js';
import { lastCommit, type McpSession, startMcpSession } from '../support/mcp-session.js';
import { SHOP_OPENAPI } from '../support/shop-openapi.js';

let fixture: CliFixture;
let session: McpSession;
let spec: string;

beforeEach(async () => {
    fixture = await startCliFixture();
    session = await startMcpSession(fixture.appData);
    spec = join(dirname(fixture.root), 'shop.yaml');

    await initRepo(fixture.root);
    await writeFile(spec, SHOP_OPENAPI);
});

afterEach(async () => {
    await session.close();
    await fixture.stop();
});

const REPORT = z.object({ document: z.string(), dryRun: z.boolean(), committed: z.boolean() });

describe('importing a document from an agent', () => {
    /** The same import as `mandor import` and the window: one plan, one commit, one report. */
    it('imports into a workspace and answers the report mandor import prints with --json', async () => {
        const report = await session.json(
            'import_document',
            { paths: [spec], workspace: 'Payments' },
            REPORT,
        );

        expect(report).toEqual(
            expect.objectContaining({ document: 'Shop', dryRun: false, committed: true }),
        );
        expect((await session.call('list_items', { workspace: 'Payments' })).text).toContain(
            'List orders',
        );
        expect(lastCommit(fixture.root)).toBe('import document Shop');
    });

    it('tells what it would do and writes nothing on a dry run', async () => {
        const report = await session.json(
            'import_document',
            { paths: [spec], workspace: 'Payments', dryRun: true },
            REPORT,
        );

        expect(report).toEqual(expect.objectContaining({ dryRun: true, committed: false }));
        expect((await session.call('list_items', { workspace: 'Payments' })).text).not.toContain(
            'List orders',
        );
    });

    it('refuses a document the app of the workspace does not import, saying what it takes', async () => {
        const answer = await session.call('import_document', { paths: [spec], workspace: 'Chat' });

        expect(answer.isError).toBe(true);
        expect(answer.text).toContain('It imports AsyncAPI.');
    });

    it('refuses a call with no document', async () => {
        const answer = await session.call('import_document', { paths: [], workspace: 'Payments' });

        expect(answer.isError).toBe(true);
    });
});
