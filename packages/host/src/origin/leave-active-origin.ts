import { flushCommits } from '../repo/commit-scheduler.js';
import { activeOriginRoot, setActiveOrigin } from './active-origin.js';
import { closeOriginRuntime, openingSettled } from './origin-runtime.js';

/**
 * Leaves the active origin: its watcher and its sync stop, what it started as it opened ends, the
 * edits of the app still owed to the history are committed, and the window is between origins
 * until another one opens. Whoever takes the directory away next (a switch, a removal) finds
 * nobody writing into it.
 */
export async function leaveActiveOrigin(): Promise<void> {
    const outgoing = activeOriginRoot();

    // Closed first: what the tree still owes stops at the commit on its way, and waits on disk.
    closeOriginRuntime();
    await openingSettled();

    if (outgoing !== null) {
        await flushCommits(outgoing);
    }

    setActiveOrigin(null);
}
