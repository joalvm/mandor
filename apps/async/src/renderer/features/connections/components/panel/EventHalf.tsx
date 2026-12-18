import { useMessages } from '@mandor/i18n';
import type { Connection, ConnectionTransport, Environment, Variable } from '@mandor/schema';
import {
    lazy,
    Suspense,
    useState,
    type ComponentProps,
    type ComponentType,
    type KeyboardEvent,
} from 'react';

import type { ComposerEvent } from '../../../../events/composer-events-store.js';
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

/** Which transports name the event they emit to: the name is a field of the trail only there. */
const NAMES_ITS_EVENT: Record<ConnectionTransport, boolean> = {
    graphql: false,
    socketio: true,
    websocket: false,
};

type EventHalfProps = Omit<ComponentProps<typeof ConnectionStrip>, 'payloadType'> & {
    connection: Connection;
    crumbs: readonly string[];
    onClose: () => void;
};

/** The event the connection holds, under the trail that names it, or what shows in its place. */
export function EventHalf({ connection, crumbs, onClose, ...strip }: EventHalfProps) {
    const { event } = strip;

    if (event === undefined) {
        const Empty = EMPTY_HALVES[connection.transport];

        return (
            <Empty
                connection={connection}
                environment={strip.environment}
                onVariablesChange={strip.onVariablesChange}
            />
        );
    }

    return <EventOpen crumbs={crumbs} event={event} onClose={onClose} strip={strip} />;
}

type EventOpenProps = {
    crumbs: readonly string[];
    event: ComposerEvent;
    onClose: () => void;
    strip: Omit<ComponentProps<typeof ConnectionStrip>, 'payloadType'>;
};

/**
 * An event on the screen: the trail that names it, where the name it is emitted to is written when
 * the transport has one, and under it the strip with what it says. The name is a draft of this
 * half, since the trail writes it and the send reads it; a draft belongs to the event it was typed
 * for. The keys that send are heard anywhere in the half, so a section the person is reading does
 * not leave them without a way to send.
 */
function EventOpen({ crumbs, event, onClose, strip }: EventOpenProps) {
    const messages = useMessages('connections');
    /** What the field says; null keeps the name of the collection on screen. */
    const [draft, setDraft] = useState<{ resource: string; value: string } | null>(null);
    const eventName = draft?.resource === event.eventResource ? draft.value : strip.eventName;

    function onKeyDown(keyEvent: KeyboardEvent<HTMLDivElement>): void {
        if (keyEvent.key !== 'Enter' || (!keyEvent.ctrlKey && !keyEvent.metaKey)) {
            return;
        }

        keyEvent.preventDefault();
        strip.onSend(event.payload, eventName);
    }

    return (
        <div
            aria-label={messages('eventHalf')}
            className="flex h-full min-h-0 min-w-0 flex-col"
            data-part="connection-event"
            onKeyDown={onKeyDown}
            role="group"
        >
            <ConnectionCrumbs
                closeLabel={messages('closeEvent')}
                field={
                    NAMES_ITS_EVENT[strip.transport]
                        ? {
                              label: messages('eventName'),
                              onValueChange: (value) => {
                                  setDraft({ resource: event.eventResource, value });
                              },
                              value: eventName,
                          }
                        : undefined
                }
                onClose={onClose}
                parts={crumbs}
                transport={strip.transport}
            />
            <ConnectionStrip
                {...strip}
                event={event}
                eventName={eventName}
                payloadType={event.payloadType}
            />
        </div>
    );
}
