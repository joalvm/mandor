import type { RepoChange } from '@mandor/git';
import { inTurn } from '@mandor/store-fs';

import { commitChange } from '../repos/commit-change.js';
import type { KnownRepo } from '../repos/known-repos.js';

/** A write of a tool: the work, where it lands in the repo and how its commit reads. */
export type RepoWrite<T> = {
    repo: KnownRepo;
    /** Spelled from the root of the repo, as git spells them; only these go in the commit. */
    paths: readonly string[];
    change: (result: T) => RepoChange;
    work: () => Promise<T>;
};

/** Whether the write went to the history of its origin, and why not when git refused. */
export type Committed = { committed: boolean; commitError?: string };

/**
 * Runs the write in the turn of its repo and saves it in one commit before the turn is over: two
 * calls an agent makes at once would otherwise meet on the lock of git. A refused commit leaves
 * the files written and is told beside the result; a failed write commits nothing.
 */
export function writtenInRepo<T extends object>(write: RepoWrite<T>): Promise<T & Committed> {
    return inTurn(write.repo.root, () => committedWrite(write));
}

/**
 * The write and its commit, for a caller that holds the turn of the repo already: a call that
 * checks several things before it writes any takes the turn first, and `writtenInRepo` would wait
 * on that same turn forever.
 */
export async function committedWrite<T extends object>(
    write: RepoWrite<T>,
): Promise<T & Committed> {
    const result = await write.work();
    const outcome = await commitChange(write.repo, write.paths, write.change(result));

    return {
        ...result,
        committed: outcome.committed,
        ...(outcome.error === undefined ? {} : { commitError: outcome.error }),
    };
}
