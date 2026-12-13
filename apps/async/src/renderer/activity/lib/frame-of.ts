import type { ActivityRecord } from '@mandor/ipc';

import { pickByKind, type ActivityEntry, type ByEntryKind } from '../activity-entry.js';

const FRAME_OF_KIND: ByEntryKind<ActivityRecord | undefined> = {
    'connection-fault': () => undefined,
    'connection-message': (entry) => entry.detail,
    'connection-script': () => undefined,
    'connection-status': () => undefined,
};

/**
 * The frame an entry stands for, when it stands for one. A fault, a script note or the socket
 * coming up crossed no wire as a frame, so what is read off a frame — its protocol message, the
 * operation it answers — is nothing there.
 */
export function frameOf(entry: ActivityEntry): ActivityRecord | undefined {
    return pickByKind(FRAME_OF_KIND, entry);
}
