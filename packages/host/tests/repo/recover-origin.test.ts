import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { commitPaths } from '@mandor/git';
import { listConflicts, writeConflict } from '@mandor/store-fs';
import { describe, expect, it } from 'vitest';

import { recoverOrigin } from '../../src/repo/recover-origin.js';
import { tempRepo } from './support/temp-repo.js';

const exec = promisify(execFile);

const repo = tempRepo();

function record(path: string, source: 'merge' | 'write') {
    return { path, source, base: 'base\n', theirs: 'theirs\n', at: '2026-12-13T10:00:00.000Z' };
}

function git(args: string[]): Promise<unknown> {
    return exec('git', args, { cwd: repo.root() });
}

async function commitText(text: string): Promise<void> {
    await repo.write('a.txt', text);
    await commitPaths(repo.root(), ['a.txt'], `a says ${text.trim()}`);
}

/** What a crash between the merge and the commit that closes it leaves: a merge still open. */
async function mergeLeftOpen(): Promise<void> {
    await commitText('base\n');
    await git(['checkout', '-q', '-b', 'theirs']);
    await commitText('theirs\n');
    await git(['checkout', '-q', '-']);
    await commitText('mine\n');
    await git(['merge', '--no-commit', 'theirs']).catch(() => undefined);
}

function sources(): Promise<string[]> {
    return listConflicts(repo.root()).then((listed) =>
        listed.conflicts.map((each) => each.record.source),
    );
}

describe('putting the repo of an origin right at opening', () => {
    it('takes away the records of a merge it undid, and keeps the others', async () => {
        await mergeLeftOpen();
        await writeConflict(repo.root(), record('workspaces/w/a.yaml', 'merge'));
        await writeConflict(repo.root(), record('workspaces/w/b.yaml', 'write'));

        await recoverOrigin(repo.root());

        expect(await sources()).toEqual(['write']);
        expect(await repo.dirty()).toBe('');
    });

    it('leaves every record alone when no merge was left open', async () => {
        await writeConflict(repo.root(), record('workspaces/w/a.yaml', 'merge'));

        await recoverOrigin(repo.root());

        expect(await sources()).toEqual(['merge']);
    });
});
