import { status } from '@mandor/git';
import type { ChangedEntity } from '@mandor/schema';
import { type DiskChange, inTurn, isWriteTemporary, readTextOrNull } from '@mandor/store-fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { flushCommits, hasPendingCommit, scheduleCommit } from './commit-scheduler.js';
import { entitiesOfPaths } from './entities-of-paths.js';
import { knownText } from './known-texts.js';
import { type SecretsHome, takeOutSecretValues } from './outside-secrets.js';

/** The paths a batch of the watcher talks about: both ends of a move. */
function pathsOf(change: DiskChange): string[] {
    if (change.kind === 'moved') {
        return [change.from, change.to];
    }

    return [change.path];
}

/**
 * Whether the disk holds something the window does not know. A path nobody has read and that
 * is not there stays quiet — nothing can have been missed — and a path that cannot be read as
 * text (a folder) is left out: its files report themselves.
 */
async function isForeign(root: string, path: string): Promise<boolean> {
    const known = knownText(root, path);
    const text = await readTextOrNull(join(root, path)).catch(() => undefined);

    if (text === undefined) {
        return false;
    }

    return known === undefined ? text !== null : known !== text;
}

/**
 * An edit the app made waits for its calm under the path itself: it already names the commit. A
 * value of a secret written into the file goes to the store first, and a file whose value the
 * store refused stays out of every commit.
 */
async function keepForHistory(root: string, path: string, home: SecretsHome): Promise<void> {
    // Taken out first: an edit of the app waiting for its calm commits what the disk holds too.
    const fit = await takeOutSecretValues(root, path, home);

    if (!fit || hasPendingCommit(root, path)) {
        return;
    }

    scheduleCommit({
        root,
        key: `outside:${path}`,
        paths: [path],
        change: { kind: 'outside-edit', path },
    });
}

/**
 * Takes one batch of the watcher: every path whose text is not what the window was given is
 * somebody else's edit. Those paths get a commit of their own, after the calm, and the window
 * is told which entities changed. What the app wrote itself is as the window believes it and
 * stays quiet. Runs in the turn of the repo, so a write of the app in flight has finished
 * noting what it wrote before its file is judged.
 */
export function followOutsideChanges(
    root: string,
    changes: DiskChange[],
    push: (entities: ChangedEntity[]) => void,
    home: SecretsHome,
): Promise<void> {
    return inTurn(root, async () => {
        const foreign: string[] = [];

        for (const path of changes.flatMap(pathsOf)) {
            if (await isForeign(root, path)) {
                foreign.push(path);
                await keepForHistory(root, path, home);
            }
        }

        const entities = entitiesOfPaths(foreign);

        if (entities.length > 0) {
            push(entities);
        }
    });
}

/**
 * Commits what the tree holds and no commit does: an edit whose commit a crash or a closed app
 * cut short, a file changed while the app was not watching. Each path gets the commit a watched
 * edit gets. The temporary of a write that never landed is removed: it was never anyone's file.
 * Left there, any of them would keep the tree dirty for good, and a dirty tree takes nothing from
 * the remote and sends no edit it holds.
 */
export async function commitLeftovers(root: string, home: SecretsHome): Promise<void> {
    await inTurn(root, async () => {
        const pending = await status(root);

        for (const path of new Set([
            ...pending.staged,
            ...pending.unstaged,
            ...pending.untracked,
        ])) {
            if (isWriteTemporary(path)) {
                await rm(join(root, path), { force: true });
            } else {
                await keepForHistory(root, path, home);
            }
        }
    });
    await flushCommits(root);
}
