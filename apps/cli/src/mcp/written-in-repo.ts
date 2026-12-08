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

/** A write of a tool of the server: one still waiting for its turn when the server stops never starts. */
export type ServedWrite<T> = RepoWrite<T> & { ended: AbortSignal };

/** Whether the write went to the history of its origin, and why not when git refused. */
export type Committed = { committed: boolean; commitError?: string };

/**
 * Runs the write in the turn of its repo and saves it in one commit before the turn is over: two
 * calls an agent makes at once would otherwise meet on the lock of git. A refused commit leaves
 * the files written and is told beside the result; a failed write commits nothing.
 */
export function writtenInRepo<T extends object>(write: ServedWrite<T>): Promise<T & Committed> {
    return inRepoTurns(write.ended, [write.repo.root], () => committedWrite(write));
}

/** Runs `work` once it holds the turn of every key, taken one after the other in this order. */
function inTurns<T>(keys: readonly string[], work: () => Promise<T>): Promise<T> {
    const [first, ...rest] = keys;

    if (first === undefined) {
        return work();
    }

    return inTurn(first, () => inTurns(rest, work));
}

/**
 * Runs `work` in the turn of every repo it writes in, taken in one order so two calls that share
 * two repos never hold one each while they wait for the other. Once the server stopped serving,
 * work still waiting never starts: the server leaves when the turns already taken are over.
 */
export function inRepoTurns<T>(
    ended: AbortSignal,
    roots: readonly string[],
    work: () => Promise<T>,
): Promise<T> {
    return inTurns([...new Set(roots)].toSorted(), async () => {
        ended.throwIfAborted();

        return work();
    });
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
