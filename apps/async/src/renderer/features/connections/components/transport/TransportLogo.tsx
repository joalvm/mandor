import { GraphqlIcon } from '@mandor/icons';
import type { ComponentType } from 'react';
import type { ConnectionTransport } from '@mandor/schema';

import { SocketIoLogo } from './SocketIoLogo.js';
import { WebsocketLogo } from './WebsocketLogo.js';

type TransportLogoProps = {
    transport: ConnectionTransport;
};

/** The logo of each transport, drawn by its own house, and the hue it wears in this window. */
const LOGOS: Record<ConnectionTransport, ComponentType<{ className?: string }>> = {
    graphql: GraphqlIcon,
    socketio: SocketIoLogo,
    websocket: WebsocketLogo,
};

/**
 * GraphQL wears the pink it has in the other app, where its method and its tab are drawn; Socket.IO
 * is the neutral one, as black as its own mark, so no two transports share a hue.
 */
const HUES: Record<ConnectionTransport, string> = {
    graphql: 'text-text-method-graphql',
    socketio: 'text-text-secondary',
    websocket: 'text-text-iris',
};

/**
 * The logo of a transport, in the hue this window gives it. The record is keyed by the
 * transport union, so the transports that arrive later — gRPC, MQTT, SSE — bring their logo
 * and their hue with them.
 */
export function TransportLogo({ transport }: TransportLogoProps) {
    const Logo = LOGOS[transport];

    return (
        <span
            aria-hidden="true"
            className={`inline-flex size-icon-md shrink-0 items-center justify-center ${HUES[transport]}`}
            data-part="transport-logo"
        >
            <Logo className="size-full" />
        </span>
    );
}
