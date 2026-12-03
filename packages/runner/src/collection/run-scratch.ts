import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { ChainLogger } from '../script/chain-output.js';

/** The folder of one run, and how it goes when the run ends. */
type RunScratch = { root: string; drop: () => Promise<void> };

/**
 * Where a run keeps the big bodies it spills. A run keeps no history, and only the pruning of the
 * history takes a body out of the store of an origin, so they never go there. The folder goes
 * when the run ends; one the system keeps is written down and left to it, never thrown: it costs
 * the run nothing.
 */
export async function openRunScratch(logger: ChainLogger): Promise<RunScratch> {
    const root = await mkdtemp(join(tmpdir(), 'mandor-run-'));

    return {
        root,
        drop: () =>
            rm(root, { recursive: true, force: true, maxRetries: 3 }).catch((error: unknown) => {
                logger.log('warn', `the bodies of a run were not removed: ${String(error)}`);
            }),
    };
}
