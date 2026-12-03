import { commitMessage, commitPaths, GitError, type RepoChange } from '@mandor/git';

import type { KnownRepo } from './known-repos.js';

/** Whether a change went to the history of its origin, and why not when git refused. */
export type CommitOutcome = { committed: boolean; error?: string | undefined };

/** What each refusal of git means to the person who ran the import. */
const REFUSALS: Record<GitError['code'], (detail: string) => string> = {
    'git-missing': () => 'git is not on this machine',
    'git-not-a-repo': () => 'the origin keeps no history',
    'git-failed': (detail) => detail.split('\n')[0] ?? detail,
};

function refusalOf(error: unknown): string {
    if (error instanceof GitError) {
        return REFUSALS[error.code](error.detail);
    }

    return error instanceof Error ? error.message : String(error);
}

/**
 * Saves a change the CLI wrote in an origin of the app in its history, as one commit, under the
 * words the app gives the same change: a change left pending would hold its sync back until
 * something saved it. Only `paths` go, spelled from the root of the repo: whatever else the tree
 * holds stays as it was. It never sends anything: the app does, with the access it keeps. A
 * folder handed with `--repo` is left to whoever runs the CLI. A refusal is told, and the files
 * stay written: the likeliest is the app open and saving at that moment, and the app saves what
 * it sees changed outside it.
 */
export async function commitChange(
    repo: KnownRepo,
    paths: readonly string[],
    change: RepoChange,
): Promise<CommitOutcome> {
    if (!repo.commits) {
        return { committed: false };
    }

    try {
        return { committed: await commitPaths(repo.root, [...paths], commitMessage(change)) };
    } catch (error) {
        return { committed: false, error: refusalOf(error) };
    }
}
