import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { initRepo } from '@mandor/git';
import { inTurn, writeRepoTree } from '@mandor/store-fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    committedWrite,
    type ServedWrite,
    writtenInRepo,
} from '../../../src/mcp/written-in-repo.js';
import type { KnownRepo } from '../../../src/repos/known-repos.js';

let root: string;
let origin: KnownRepo;

function git(...args: string[]): string {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mandor-written-in-repo-'));
    origin = { origin: 'Local', id: 'local', root, commits: true };

    await writeRepoTree(root, 'Demo');
    await initRepo(root);
});

afterEach(async () => {
    await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

/** A write of one file whose commit names it, made while the server serves. */
function fileWrite(repo: KnownRepo, name: string): ServedWrite<{ name: string }> {
    return {
        repo,
        ended: new AbortController().signal,
        paths: [`${name}.txt`],
        change: (result) => ({ kind: 'create-item', name: result.name }),
        work: async () => {
            await writeFile(join(root, `${name}.txt`), `${name}\n`);

            return { name };
        },
    };
}

describe('a write of a tool, saved in the history of its origin', () => {
    /** An agent may call two tools at once: git takes one commit at a time, and both land. */
    it('saves two writes made at once, each in a commit of its own', async () => {
        const written = await Promise.all([
            writtenInRepo(fileWrite(origin, 'one')),
            writtenInRepo(fileWrite(origin, 'two')),
        ]);

        expect(written).toEqual([
            { name: 'one', committed: true },
            { name: 'two', committed: true },
        ]);
        expect(git('log', '-2', '--format=%s').split('\n').toSorted()).toEqual([
            'create item one',
            'create item two',
        ]);
        expect(git('status', '--porcelain')).toBe('');
    });

    /** A call that writes in several repos takes their turns first, and saves inside them. */
    it('saves a write for a caller that already holds the turn of the repo', async () => {
        const written = await inTurn(root, () => committedWrite(fileWrite(origin, 'one')));

        expect(written).toEqual({ name: 'one', committed: true });
        expect(git('log', '-1', '--format=%s')).toBe('create item one');
    });

    /** The agent left while this one waited for its turn: a write that has not started never does. */
    it('starts no write once the server stopped serving', async () => {
        const commits = git('rev-list', '--count', 'HEAD');
        const written = writtenInRepo({ ...fileWrite(origin, 'one'), ended: AbortSignal.abort() });

        await expect(written).rejects.toThrow('aborted');
        await expect(readFile(join(root, 'one.txt'))).rejects.toThrow('ENOENT');
        expect(git('rev-list', '--count', 'HEAD')).toBe(commits);
    });

    it('writes and commits nothing in a folder handed with --repo', async () => {
        const written = await writtenInRepo(fileWrite({ ...origin, commits: false }, 'one'));

        expect(written).toEqual({ name: 'one', committed: false });
        expect(await readFile(join(root, 'one.txt'), 'utf8')).toBe('one\n');
        expect(git('status', '--porcelain')).toBe('?? one.txt');
    });

    it('commits nothing when the write fails', async () => {
        const commits = git('rev-list', '--count', 'HEAD');
        const failed = writtenInRepo({
            ...fileWrite(origin, 'one'),
            work: () => Promise.reject(new Error('refused')),
        });

        await expect(failed).rejects.toThrow('refused');
        expect(git('rev-list', '--count', 'HEAD')).toBe(commits);
    });
});
