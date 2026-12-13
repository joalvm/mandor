import type * as Fs from 'node:fs/promises';
import { stat, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { recoverRepo } from '../../src/repo/recover-repo.js';
import { initializedRepos, removeRepo, type Repo } from '../support/repo.js';

/** The lock whose git finishes while it is being looked at: it goes between the list and the look. */
const FINISHING = 'finishing.lock';

vi.mock('node:fs/promises', async () => {
    const actual = await vi.importActual<typeof Fs>('node:fs/promises');

    return {
        ...actual,
        stat: async (...args: Parameters<typeof actual.stat>) => {
            const [path] = args;

            if (String(path).endsWith(FINISHING)) {
                await actual.rm(path, { force: true });
            }

            return actual.stat(...args);
        },
    };
});

const initialized = initializedRepos();

let repo: Repo | null = null;

afterEach(async () => {
    if (repo !== null) {
        await removeRepo(repo);
        repo = null;
    }
});

async function deadLock(path: string): Promise<void> {
    const long = new Date(Date.now() - 10 * 60_000);

    await writeFile(path, '', 'utf8');
    await utimes(path, long, long);
}

describe('putting a repo right while a git of someone else runs in it (recover-repo)', () => {
    /** A git of the person or of the CLI ends at any moment: its lock goes while the repo is opened. */
    it('goes on when a lock is gone between the listing and the look at it', async () => {
        repo = await initialized();
        const gitDir = join(repo.root, '.git');

        await deadLock(join(gitDir, FINISHING));
        await deadLock(join(gitDir, 'index.lock'));

        await expect(recoverRepo(repo.root)).resolves.toEqual({ mergeAborted: false });
        await expect(stat(join(gitDir, 'index.lock'))).rejects.toThrow();
    });
});
