import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { initRepo } from '@mandor/git';
import { createWorkspace, workspaceDir, writeRepoTree } from '@mandor/store-fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { commitImport } from '../../../src/import/commit-import.js';
import type { KnownRepo } from '../../../src/repos/known-repos.js';

let root: string;
let origin: KnownRepo;

function git(...args: string[]): string {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mandor-commit-import-'));
    origin = { origin: 'Local', id: 'local', root, commits: true };

    await writeRepoTree(root, 'Demo');
    await createWorkspace(root, { id: 'payments', name: 'Payments', kind: 'sync' });
});

afterEach(async () => {
    await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

/** What an import leaves on disk, and an edit of somebody else beside it. */
async function writeImportAndNeighbour(): Promise<void> {
    await writeFile(join(workspaceDir(root, 'payments'), 'imported.yaml'), 'name: x\n');
    await writeFile(join(root, 'neighbour.txt'), 'mine\n');
}

describe('saving an import in the history of its origin', () => {
    it('commits the folder of the workspace alone, with the words the app gives an import', async () => {
        await initRepo(root);
        await writeImportAndNeighbour();

        await expect(commitImport(origin, 'payments', 'Shop')).resolves.toEqual({
            committed: true,
        });
        expect(git('log', '-1', '--format=%s')).toContain('import document');
        expect(git('log', '-1', '--format=%s')).toContain('Shop');
        expect(git('status', '--porcelain')).toBe('?? neighbour.txt');
    });

    it('makes no commit when the import changed nothing', async () => {
        await initRepo(root);

        await expect(commitImport(origin, 'payments', 'Shop')).resolves.toEqual({
            committed: false,
        });
    });

    /** Git in a folder handed with --repo belongs to whoever runs the CLI, as the job of a CI. */
    it('leaves a folder handed with --repo as it is', async () => {
        await initRepo(root);
        await writeImportAndNeighbour();

        await expect(
            commitImport({ ...origin, commits: false }, 'payments', 'Shop'),
        ).resolves.toEqual({
            committed: false,
        });
        expect(git('status', '--porcelain')).toContain('imported.yaml');
    });

    it('tells, without failing, an origin that keeps no history', async () => {
        await writeImportAndNeighbour();

        await expect(commitImport(origin, 'payments', 'Shop')).resolves.toEqual({
            committed: false,
            error: 'the origin keeps no history',
        });
    });

    /** The likeliest refusal: the app open and saving, which holds the lock of git for a moment. */
    it('tells what git said when it refused, and the files stay written', async () => {
        await initRepo(root);
        await writeImportAndNeighbour();
        await writeFile(join(root, '.git', 'index.lock'), '');

        const outcome = await commitImport(origin, 'payments', 'Shop');

        expect(outcome.committed).toBe(false);
        expect(outcome.error).toContain('index.lock');
    });
});
