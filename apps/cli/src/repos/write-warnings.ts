import { relative } from 'node:path';

import type { LoadWarning } from '@mandor/store-fs';

import type { Output } from '../cli/cli-io.js';
import type { KnownRepo } from './known-repos.js';

/** Tells each file of a repo that could not be read, by its place in the repo, and goes on. */
export function writeWarnings(
    err: Output,
    repo: KnownRepo,
    warnings: readonly LoadWarning[],
): void {
    for (const warning of warnings) {
        const where = relative(repo.root, warning.path);

        err.write(
            `${err.paint('yellow', 'warning')}: ${repo.origin}: ${where}: ${warning.message}\n`,
        );
    }
}
