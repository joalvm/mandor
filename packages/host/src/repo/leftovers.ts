import { status } from '@mandor/git';
import { inTurn, isWriteTemporary } from '@mandor/store-fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { trackWrite } from '../runtime/write-drain.js';
import { commitHeld, hasPendingCommit } from './commit-scheduler.js';
import { outsideCommit } from './outside-changes.js';
import { type SecretsHome, takeOutSecretValues } from './outside-secrets.js';

/** What a repo held when it opened and no commit does yet. */
type Owed = { home: SecretsHome; paths: Set<string> };

/**
 * By root, and kept when its origin closes: a change of structure asked of it later commits what
 * is under it before taking it away.
 */
const owedByRoot = new Map<string, Owed>();

/**
 * Takes stock of what the tree holds and no commit does: an edit whose commit a crash or a closed
 * app cut short, a file changed while the app was not watching. The temporary of a write that
 * never landed is removed: it was never anyone's file. A value typed into a secret leaves its
 * file here, before anything can commit it. The commits are left owed: reading the repo does not
 * need them.
 */
export function sweepLeftovers(root: string, home: SecretsHome): Promise<void> {
    return inTurn(root, async () => {
        const { staged, unstaged, untracked } = await status(root);
        const paths = new Set<string>();

        for (const path of new Set([...staged, ...unstaged, ...untracked])) {
            if (await takeStockOf(root, path, home)) {
                paths.add(path);
            }
        }

        owedByRoot.set(root, { home, paths });
    });
}

/** Whether the history is owed this path, once a temporary is gone and a secret is out of it. */
async function takeStockOf(root: string, path: string, home: SecretsHome): Promise<boolean> {
    if (isWriteTemporary(path)) {
        await rm(join(root, path), { force: true });

        return false;
    }

    return takeOutSecretValues(root, path, home);
}

/**
 * Commits what the sweep left owed, each path in its own commit and its own turn of the repo, so
 * a save made meanwhile waits for one commit and not for all of them. Stopped, what remains stays
 * on disk, where the next opening finds it. Left there for good, it would keep the tree dirty, and
 * a dirty tree takes nothing from the remote.
 */
export async function commitLeftovers(root: string, stopped: () => boolean): Promise<void> {
    for (const path of owedByRoot.get(root)?.paths ?? []) {
        if (stopped()) {
            return;
        }

        await trackWrite(inTurn(root, () => settle(root, path)));
    }
}

/**
 * Commits what is owed at or under `places`, in a turn the caller holds: what the tree held there
 * lands under its own message before the change of the caller does.
 */
export async function commitOwed(root: string, places: readonly string[]): Promise<void> {
    const covered = [...(owedByRoot.get(root)?.paths ?? [])].filter((path) =>
        places.some((place) => path === place || path.startsWith(`${place}/`)),
    );

    for (const path of covered) {
        await settle(root, path);
    }
}

async function settle(root: string, path: string): Promise<void> {
    const owed = owedByRoot.get(root);

    // An edit of the app waiting for its calm commits the path already, under its own name.
    if (owed?.paths.delete(path) !== true || hasPendingCommit(root, path)) {
        return;
    }

    // Looked at again in the turn of its commit: a value may have been typed in since the sweep.
    if (await takeOutSecretValues(root, path, owed.home)) {
        await commitHeld(outsideCommit(root, path));
    }
}
