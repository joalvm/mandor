import type { RecordStatus, WsState } from '@mandor/ipc';
import type { Connection } from '@mandor/schema';

import type { ConnectionFault } from '../../activity/activity-entry.js';

import type { DialedTarget } from './lib/dialed-target.js';

/** The resting answer for every connection the recorder does not write. */
export const RESTING_RECORDING: RecordStatus = Object.freeze({ active: false, entries: 0 });

export type ConnectionsSlice = {
    activeConnectionId: string | null;
    attempts: Record<string, number>;
    connections: Connection[];
    /** What each live connection was dialed with, to tell when the address was edited after. */
    dialed: Record<string, DialedTarget>;
    faults: Record<string, ConnectionFault>;
    /** When each open socket opened, for the time it has been connected. */
    openedAt: Record<string, number>;
    recordings: Record<string, RecordStatus>;
    /** The connection whose row is being renamed in place, if any. */
    renaming: string | null;
    /**
     * The connections that ran out of tries and open again when the network returns. Any move
     * of the person on one — connect, edit, delete — takes its mark, and so does any push after.
     */
    revivable: Record<string, true>;
    states: Record<string, WsState>;
};

export function initialConnectionsSlice(): ConnectionsSlice {
    return {
        activeConnectionId: null,
        attempts: {},
        connections: [],
        dialed: {},
        faults: {},
        openedAt: {},
        recordings: {},
        renaming: null,
        revivable: {},
        states: {},
    };
}
