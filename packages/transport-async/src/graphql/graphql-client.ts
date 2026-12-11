import { CloseCode, MessageType } from 'graphql-ws/client';

import type { AsyncClient, AsyncClientEvents, OperationsChannel } from '../client/async-client.js';
import type { WsClientOptions } from '../client/dial-options-of.js';
import type { WsClientState } from '../client/ws-client-state.js';
import type { WsMessage } from '../client/ws-message.js';
import { WsClient } from '../client/ws-client.js';
import {
    graphqlFrameText,
    OFFERS,
    readFrame,
    speechOf,
    type GraphqlEvent,
    type GraphqlFrameKind,
    type GraphqlProtocol,
} from './graphql-protocol.js';

/** How long the server may take to acknowledge the greeting before the socket is closed. */
const DEFAULT_ACK_TIMEOUT_MS = 10_000;

type Timer = ReturnType<typeof setTimeout>;

export type GraphqlClientOptions = WsClientOptions & {
    /** The protocol to speak; `auto`, or absent, offers both and uses the one the server picks. */
    protocol?: 'auto' | GraphqlProtocol | undefined;
    /** What the greeting carries, already resolved. */
    connectionParams?: Record<string, unknown> | undefined;
    ackTimeoutMs?: number | undefined;
    /** How often the client pings while open; absent or zero is never. */
    pingIntervalMs?: number | undefined;
};

/**
 * A GraphQL socket: a websocket that greets the server, waits for it to acknowledge, and only
 * then reports itself open — so an open socket is one the server accepted. The websocket under
 * it keeps what a websocket keeps: TLS, proxy, headers, keepalive and the handshake. Operations
 * are not its business: it writes them when asked, and says what each frame read was.
 */
export class GraphqlClient implements AsyncClient {
    readonly operations: OperationsChannel = {
        start: (id, payload) => this.write(this.speech.start, id, payload),
        stop: (id) => this.write(this.speech.stop, id),
    };

    private readonly ws: WsClient;
    private current: WsClientState = 'idle';
    private speech = speechOf('');
    private ackTimer: Timer | undefined;
    private pingTimer: Timer | undefined;

    constructor(
        url: string,
        private readonly events: AsyncClientEvents,
        private readonly options: GraphqlClientOptions = {},
    ) {
        this.ws = new WsClient(
            url,
            {
                onState: (state) => {
                    this.handleState(state);
                },
                onMessage: (message) => {
                    this.handleMessage(message);
                },
                onClose: (code, reason) => {
                    events.onClose(code, reason);
                },
                onError: (error) => {
                    events.onError(error);
                },
            },
            { ...options, subprotocols: OFFERS[options.protocol ?? 'auto'] },
        );
    }

    get state(): WsClientState {
        return this.current;
    }

    open(): void {
        this.ws.open();
    }

    /** A frame written as it is: the caller wrote it whole, in the protocol it chose. */
    send(data: string): void {
        this.ws.send(data);
    }

    close(): void {
        const terminate = this.speech.terminate;

        if (this.current === 'open' && terminate !== undefined) {
            this.say('terminate', terminate);
        }

        this.ws.close();
    }

    dispose(): void {
        this.stopTimers();
        this.ws.dispose();
        this.current = 'closed';
    }

    private setState(state: WsClientState): void {
        this.current = state;
        this.events.onState(state);
    }

    /** The socket opening is the greeting's turn; the client opens when the server answers it. */
    private handleState(state: WsClientState): void {
        if (state === 'open') {
            this.greet();

            return;
        }

        this.stopTimers();
        this.setState(state);
    }

    private greet(): void {
        this.speech = speechOf(this.ws.protocol);
        this.say('init', MessageType.ConnectionInit, undefined, this.options.connectionParams);
        this.ackTimer = setTimeout(() => {
            this.ws.close(
                CloseCode.ConnectionAcknowledgementTimeout,
                'Connection acknowledgement timeout',
            );
        }, this.options.ackTimeoutMs ?? DEFAULT_ACK_TIMEOUT_MS);
    }

    private handleMessage(message: WsMessage): void {
        if (message.kind !== 'text') {
            this.events.onMessage(message);

            return;
        }

        const event = readFrame(this.speech, message.data);

        this.events.onMessage(event === undefined ? message : { ...message, graphql: event });

        if (event !== undefined) {
            this.react(event);
        }
    }

    /** A ping is answered at once, as the protocol asks; an acknowledgement opens the socket. */
    private react(event: GraphqlEvent): void {
        const answer = this.speech.answers[event.kind];

        if (answer !== undefined) {
            this.say(answer.kind, answer.type);
        }

        if (event.kind === 'ack' && this.current !== 'open') {
            this.acknowledge();
        }
    }

    private acknowledge(): void {
        const interval = this.options.pingIntervalMs ?? 0;
        const ping = this.speech.ping;

        clearTimeout(this.ackTimer);
        this.ackTimer = undefined;

        if (interval > 0 && ping !== undefined) {
            this.pingTimer = setInterval(() => {
                this.say('ping', ping);
            }, interval);
        }

        this.setState('open');
    }

    private stopTimers(): void {
        clearTimeout(this.ackTimer);
        clearInterval(this.pingTimer);
        this.ackTimer = undefined;
        this.pingTimer = undefined;
    }

    /** Writes a frame and answers its text; what the channel writes is reported by its caller. */
    private write(type: string, id?: string, payload?: unknown): string {
        const data = graphqlFrameText(type, id, payload);

        this.ws.send(data);

        return data;
    }

    /**
     * Writes a frame the client sends on its own account, and tells the timeline it left. A
     * socket that is already hanging up says nothing: a server's last ping can land after the
     * close was asked for, and the answer would have nowhere to go.
     */
    private say(kind: GraphqlFrameKind, type: string, id?: string, payload?: unknown): void {
        if (this.ws.state !== 'open') {
            return;
        }

        const data = this.write(type, id, payload);

        this.events.onSent?.({ data, graphql: { kind, operationId: id } });
    }
}
