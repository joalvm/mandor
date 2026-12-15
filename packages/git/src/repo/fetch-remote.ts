import { runNetwork } from '../git/run.js';
import type { NetworkAccess } from '../git/network-access.js';

/**
 * Brings what the origin has into the remote-tracking refs and touches nothing of the work. The
 * progress keeps a long transfer from reading as silence: see `cloneRepo`.
 */
export async function fetchRemote(root: string, access: NetworkAccess): Promise<void> {
    await runNetwork(['fetch', '--progress', 'origin'], root, access);
}
