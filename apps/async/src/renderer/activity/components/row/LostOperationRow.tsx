import { useLanguage, useMessages } from '@mandor/i18n';
import { DisconnectIcon } from '@mandor/icons';
import type { LocalEnd } from '@mandor/ipc';

import type { ConnectionMessageEntry } from '../../activity-entry.js';
import { recordNameOf } from '../../lib/event-name.js';
import { formatActivityTime } from '../../lib/format-activity-time.js';

/** What each way of ending says: the result is unknown, or the server had answered. */
const MESSAGE_OF_END = {
    interrupted: 'operationInterrupted',
    lost: 'operationLost',
} as const satisfies Record<LocalEnd, string>;

type LostOperationRowProps = {
    end: LocalEnd;
    entry: ConnectionMessageEntry;
};

/**
 * What the window says of an operation whose socket dropped: before the server answered, it does
 * not know if the server ran it; after, the server had answered and never said it was done. Either
 * way it did not ask again, since a write asked for twice is done twice. It is one more line
 * between the frames, in the gray of the chrome: nothing the server did wrong, and nothing to act
 * on here, because sending it again is the send button's.
 */
export function LostOperationRow({ end, entry }: LostOperationRowProps) {
    const messages = useMessages('connections');
    const language = useLanguage();
    const name = recordNameOf(entry.detail) ?? messages('operationAnonymous');

    return (
        <div
            className="flex h-row min-w-0 flex-1 items-center gap-gap-group px-pad-control text-xs tabular-nums"
            data-lost="true"
            data-part="activity-row"
        >
            <span
                aria-hidden="true"
                className="flex w-6 shrink-0 items-center justify-center text-text-secondary"
            >
                <DisconnectIcon size="sm" />
            </span>
            <span className="max-w-45 shrink-0 truncate font-semibold" data-part="activity-name">
                {name}
            </span>
            <span
                className="min-w-0 flex-1 truncate text-text-secondary"
                data-part="activity-lost-message"
            >
                {messages(MESSAGE_OF_END[end])}
            </span>
            <time
                className="w-16 shrink-0 text-text-secondary"
                dateTime={new Date(entry.at).toISOString()}
            >
                {formatActivityTime(entry.at, language)}
            </time>
            {/* The column of the bytes, empty: nothing was written, the moment stays under the others. */}
            <span aria-hidden="true" className="w-13 shrink-0" />
        </div>
    );
}
