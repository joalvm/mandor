import { rmSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { bodiesDir } from '@mandor/store-fs';

import { forgetSpills } from '../request/disk-body-spill.js';
import type { ChainLogger } from '../script/chain-output.js';

/** The folder of one run: how its bodies go once a request is over, and how it goes itself. */
export type RunScratch = { root: string; clear: () => Promise<void>; drop: () => Promise<void> };

/** The folders of the runs still going. */
const OPEN = new Set<string>();

/**
 * Removes at once the folders of the runs still going. A process that exits mid-run, at a second
 * Ctrl+C or a crash, runs no promise any more: this is all it can still do for them. What the
 * system keeps stays: an exit has nobody left to tell, and a throw here would change its code.
 */
function dropOpenAtExit(): void {
    for (const root of OPEN) {
        try {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        } catch {
            // Left to the system, as a folder of the temp dir is.
        }
    }
}

function removed(path: string, logger: ChainLogger): Promise<void> {
    return rm(path, { recursive: true, force: true, maxRetries: 3 }).catch((error: unknown) => {
        logger.log('warn', `the bodies of a run were not removed: ${String(error)}`);
    });
}

/** The run is over with its folder: nothing waits for the process to exit to take it. */
function letGo(root: string): void {
    OPEN.delete(root);
    forgetSpills(root);

    if (OPEN.size === 0) {
        process.off('exit', dropOpenAtExit);
    }
}

/**
 * Where a run keeps the big bodies it spills. A run keeps no history, and only the pruning of the
 * history takes a body out of the store of an origin, so they never go there. A body goes once its
 * request is over, and the folder when the run ends, or when the process exits before it; one the
 * system keeps is written down and left to it, never thrown: it costs the run nothing.
 */
export async function openRunScratch(logger: ChainLogger): Promise<RunScratch> {
    const root = await mkdtemp(join(tmpdir(), 'mandor-run-'));

    if (OPEN.size === 0) {
        process.on('exit', dropOpenAtExit);
    }

    OPEN.add(root);

    return {
        root,
        clear: () => removed(bodiesDir(root), logger),
        drop: async () => {
            letGo(root);
            await removed(root, logger);
        },
    };
}
