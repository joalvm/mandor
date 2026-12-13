import { runNetwork } from '../git/run.js';
import type { NetworkAccess } from '../git/network-access.js';

/**
 * Brings the whole repo of an origin to `dest`, which must not exist yet. A remote with nothing
 * in it clones as an empty repo, and what to do with that is the caller's to decide.
 *
 * Git reports its progress only to a terminal unless asked, and the call is ended after a stretch
 * of silence: without the report, a large origin on a slow line is cut halfway every time.
 */
export async function cloneRepo(access: NetworkAccess, dest: string): Promise<void> {
    await runNetwork(['clone', '--progress', '--', access.url, dest], null, access);
}
