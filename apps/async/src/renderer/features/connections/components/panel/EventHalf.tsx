import { useMessages } from '@mandor/i18n';
import type { Connection, ConnectionTransport, Environment, Variable } from '@mandor/schema';
import { lazy, Suspense, type ComponentProps, type ComponentType } from 'react';

import { ConnectionStrip } from '../strip/ConnectionStrip.js';
import { ConnectionCrumbs } from './ConnectionCrumbs.js';
import { NoEventOpen } from './NoEventOpen.js';

type EmptyHalfProps = {
    connection: Connection;
    environment: Environment | undefined;
    onVariablesChange: (variables: readonly Variable[]) => void;
};

/**
 * The editor of GraphQL and its language service weigh more than the rest of the window put
 * together: the half loads the first time a GraphQL connection draws one, not with the window.
 */
const GraphqlOperationHalfLoaded = lazy(async () => ({
    default: (await import('./GraphqlOperationHalf.js')).GraphqlOperationHalf,
}));

/** The operation half of a GraphQL connection, drawn once it has loaded. */
function GraphqlEmptyHalf(props: EmptyHalfProps) {
    return (
        <Suspense fallback={null}>
            <GraphqlOperationHalfLoaded {...props} />
        </Suspense>
    );
}

/**
 * What the half shows while the connection holds no event. A connection of GraphQL is where an
 * operation is written, so it shows the editor of one; the others have nothing to write until an
 * event is picked from the collection, and say so.
 */
const EMPTY_HALVES: Record<ConnectionTransport, ComponentType<EmptyHalfProps>> = {
    graphql: GraphqlEmptyHalf,
    socketio: NoEventOpen,
    websocket: NoEventOpen,
};

type EventHalfProps = Omit<ComponentProps<typeof ConnectionStrip>, 'payloadType'> & {
    connection: Connection;
    crumbs: readonly string[];
    onClose: () => void;
};

/** The event the connection holds, under the trail that names it, or what shows in its place. */
export function EventHalf({ connection, crumbs, onClose, ...strip }: EventHalfProps) {
    const messages = useMessages('connections');

    if (strip.event === undefined) {
        const Empty = EMPTY_HALVES[connection.transport];

        return (
            <Empty
                connection={connection}
                environment={strip.environment}
                onVariablesChange={strip.onVariablesChange}
            />
        );
    }

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col" data-part="connection-event">
            <ConnectionCrumbs
                closeLabel={messages('closeEvent')}
                onClose={onClose}
                parts={crumbs}
                transport={strip.transport}
            />
            <ConnectionStrip {...strip} payloadType={strip.event.payloadType} />
        </div>
    );
}
