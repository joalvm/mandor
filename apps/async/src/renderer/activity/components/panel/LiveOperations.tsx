import { useMessages } from '@mandor/i18n';
import { fireAndForget } from '@mandor/shell';
import { IconButton } from '@mandor/ui';
import { useStore } from 'zustand';

import {
    liveOperationsStore,
    NO_LIVE_OPERATIONS,
} from '../../../operation-composer/live-operations-store.js';
import { stopOperation } from '../../../operation-composer/stop-operation.js';

type LiveOperationsProps = {
    /** The connection whose operations stand here; none for a timeline that belongs to no connection. */
    connectionId: string | undefined;
};

/**
 * The operations still alive on a connection, in a line over its timeline, each with the way to
 * stop it. A subscription goes on until somebody says so, and a list that hid it would leave the
 * way out to whoever remembered to look. The line is there only while one runs, in the gray of
 * the rest of the chrome: nothing here is a state to alarm about.
 */
export function LiveOperations({ connectionId }: LiveOperationsProps) {
    const messages = useMessages('connections');
    const alive = useStore(
        liveOperationsStore,
        (state) =>
            (connectionId === undefined ? undefined : state.byConnection[connectionId]) ??
            NO_LIVE_OPERATIONS,
    );

    if (connectionId === undefined || alive.length === 0) {
        return null;
    }

    return (
        <ul
            aria-label={messages('liveOperations')}
            className="flex h-section shrink-0 items-center gap-gap-control overflow-hidden border-b border-border-subtle px-pad-panel text-xs text-text-secondary"
            data-part="live-operations"
        >
            {alive.map(({ name, operationId }) => {
                const label = name ?? messages('operationAnonymous');

                return (
                    <li
                        className="flex min-w-0 items-center gap-gap-tight"
                        data-part="live-operation"
                        key={operationId}
                    >
                        <span className="min-w-0 truncate">{label}</span>
                        <IconButton
                            icon="close"
                            label={messages('stopOperation', { name: label })}
                            onClick={() => {
                                fireAndForget(stopOperation(connectionId, operationId));
                            }}
                            size="xs"
                        />
                    </li>
                );
            })}
        </ul>
    );
}
