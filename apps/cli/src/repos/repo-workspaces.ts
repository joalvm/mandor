import type { Workspace } from '@mandor/schema';
import { loadRepo } from '@mandor/store-fs';

import type { Output } from '../cli/cli-io.js';
import type { KnownRepo } from './known-repos.js';
import { writeWarnings } from './write-warnings.js';

/** A workspace, and the repo it lives in. */
export type FoundWorkspace = { repo: KnownRepo; workspace: Workspace };

/** Every workspace of the repos, read side by side; what a repo could not read is told on `err`. */
export async function repoWorkspaces(
    repos: readonly KnownRepo[],
    err: Output,
): Promise<FoundWorkspace[]> {
    // What `loadRepo` answers carries a `repo` of its own, the record of the repo file: kept
    // apart, it cannot take the place of the repo the command was handed.
    const loaded = await Promise.all(
        repos.map(async (repo) => ({ repo, read: await loadRepo(repo.root) })),
    );

    return loaded.flatMap(({ repo, read }) => {
        writeWarnings(err, repo, read.warnings);

        return read.workspaces.map((workspace) => ({ repo, workspace }));
    });
}
