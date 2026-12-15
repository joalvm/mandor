import { mkdir, readFile, stat, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { run } from '../../src/git/run.js';
import { mergeRemote } from '../../src/repo/merge-remote.js';
import { recoverRepo } from '../../src/repo/recover-repo.js';
import { status } from '../../src/repo/status.js';
import { divergences, type Divergence } from '../support/diverge.js';
import { withFixedIdentity } from '../support/git-environment.js';
import { initializedRepos, removeRepo, type Repo } from '../support/repo.js';

const diverge = divergences();
const initialized = initializedRepos();

let pair: Divergence | null = null;
let repo: Repo | null = null;

beforeEach(() => {
    withFixedIdentity();
});

afterEach(async () => {
    if (pair !== null) {
        await removeRepo(pair.repo);
        pair = null;
    }

    if (repo !== null) {
        await removeRepo(repo);
        repo = null;
    }
});

/** `--verify -q` fails without a word when there is no merge: it answers nothing then. */
function isOpen(root: string): Promise<boolean> {
    return run(['rev-parse', '-q', '--verify', 'MERGE_HEAD'], root).then(
        (head) => head !== '',
        () => false,
    );
}

function exists(path: string): Promise<boolean> {
    return stat(path).then(
        () => true,
        () => false,
    );
}

/** A lock as a git that died holding it leaves it: written long enough ago to be nobody's. */
async function deadLock(path: string): Promise<void> {
    const long = new Date(Date.now() - 10 * 60_000);

    await writeFile(path, '', 'utf8');
    await utimes(path, long, long);
}

describe('putting a repo right before anything runs in it (recover-repo)', () => {
    /** A crash between the merge and the commit that closes it would refuse every commit after. */
    it('undoes a merge left open, leaves the tree as it was, and says so', async () => {
        pair = await diverge(
            { 'a.txt': 'MINE\ntwo\nthree\n' },
            { 'a.txt': 'THEIRS\ntwo\nthree\n' },
        );

        const before = await run(['rev-parse', 'HEAD'], pair.mine);

        await mergeRemote(pair.mine);
        await writeFile(join(pair.mine, 'a.txt'), 'half written\n', 'utf8');

        await expect(recoverRepo(pair.mine)).resolves.toEqual({ mergeAborted: true });
        expect(await isOpen(pair.mine)).toBe(false);
        expect((await status(pair.mine)).clean).toBe(true);
        expect(await run(['rev-parse', 'HEAD'], pair.mine)).toBe(before);
        expect(await readFile(join(pair.mine, 'a.txt'), 'utf8')).toBe('MINE\ntwo\nthree\n');
    });

    it('answers no merge for a repo that had none open', async () => {
        repo = await initialized();

        await expect(recoverRepo(repo.root)).resolves.toEqual({ mergeAborted: false });
    });

    /** While a dead git's lock stays, every commit and every fetch of the repo fails. */
    it('removes the locks a dead git left, and leaves alone one a live git is holding', async () => {
        repo = await initialized();

        const git = join(repo.root, '.git');

        await deadLock(join(git, 'index.lock'));
        await mkdir(join(git, 'refs', 'remotes', 'origin'), { recursive: true });
        await deadLock(join(git, 'refs', 'remotes', 'origin', 'main.lock'));
        await writeFile(join(git, 'HEAD.lock'), '', 'utf8');

        await recoverRepo(repo.root);

        expect(await exists(join(git, 'index.lock'))).toBe(false);
        expect(await exists(join(git, 'refs', 'remotes', 'origin', 'main.lock'))).toBe(false);
        expect(await exists(join(git, 'HEAD.lock'))).toBe(true);
    });

    /** `.gitignore` is a file of the repo: a change pulled from someone else can drop its rule. */
    it('keeps the private directory out when the ignore file of the repo lost its rule', async () => {
        repo = await initialized();
        await writeFile(join(repo.root, '.gitignore'), 'node_modules/\n', 'utf8');
        await mkdir(join(repo.root, '.mandor'), { recursive: true });
        await writeFile(join(repo.root, '.mandor', 'cookies.json'), '{}', 'utf8');

        await recoverRepo(repo.root);
        await recoverRepo(repo.root);

        const exclude = await readFile(join(repo.root, '.git', 'info', 'exclude'), 'utf8');

        expect((await status(repo.root)).untracked).toEqual([]);
        expect(exclude.split('\n').filter((line) => line === '.mandor/')).toHaveLength(1);
    });
});
