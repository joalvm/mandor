import { namespacedUrl } from '../url/namespaced-url.js';
import { DEFAULT_HANDSHAKE_TIMEOUT_MS } from './client-network.js';
import { SocketIoSendError } from './socketio-send-error.js';
import type { AsyncClientEvents, AsyncClientSend } from './async-client.js';
import { dialSocketIo, type DialedSocket, type SocketIoDialOptions } from './socketio-dial.js';
import { WsClientError } from './ws-client-error.js';
import type { WsClientState } from './ws-client-state.js';
import type { WsMessage } from './ws-message.js';

/** How an ending nobody asked for arrives on the timeline: the way a hangup would. */
const HANGUP_CLOSE_CODE = 1006;

/**
 * The protocol names its endings; the timeline knows close codes. A close we asked for is the
 * normal one, and every other ending is a hangup.
 */
const CLOSE_CODE_OF_REASON: ReadonlyMap<string, number> = new Map([['io client disconnect', 1000]]);

export type SocketIoClientOptions = SocketIoDialOptions & {
    /** The namespace this client joins; absent is the root one the url points at. */
    namespace?: string | undefined;
};

/**
 * One Socket.IO socket behind the port every client promises. The protocol's own reconnection
 * and its auto-connect are switched off on purpose: Mandor owns the retry policy and the moment
 * of dialling, so two policies would not agree on what the state means.
 */
export class SocketIoClient {
    private socket: DialedSocket | undefined;
    private current: WsClientState = 'idle';
    private deadline: ReturnType<typeof setTimeout> | undefined;

    constructor(
        private readonly url: string,
        private readonly events: AsyncClientEvents,
        private readonly options: SocketIoClientOptions = {},
    ) {}

    get state(): WsClientState {
        return this.current;
    }

    open(): void {
        if (this.current !== 'idle') {
            throw new WsClientError('open', this.current);
        }

        this.setState('connecting');

        const { namespace, ...dial } = this.options;
        const socket = dialSocketIo(namespacedUrl(this.url, namespace), dial);

        this.socket = socket;
        this.armDeadline(socket);

        socket.on('connect', () => {
            this.setState('open');
        });
        socket.on('disconnect', (reason: string) => {
            this.handleDisconnect(reason);
        });
        socket.on('connect_error', (error: Error) => {
            this.handleError(error);
        });
        // Every named event the server sends enters the same report; the reserved ones do not
        // pass through here — they have their own listeners above.
        socket.onAny((event: string, ...raw: unknown[]) => {
            this.events.onMessage({ ...messageOf(argumentsOf(raw)), event });
        });

        socket.connect();
    }

    send(data: string, send?: AsyncClientSend): void {
        if (this.current !== 'open' || this.socket === undefined) {
            throw new WsClientError('send', this.current);
        }

        // The protocol has no unnamed emission: an event with no name is a request nobody
        // asked for, refused here instead of sent as an empty one.
        if (send?.event === undefined || send.event === '') {
            throw new SocketIoSendError();
        }

        const payload = payloadOf(data, send);

        if (send.ack === undefined) {
            this.socket.emit(send.event, payload);

            return;
        }

        const { id } = send.ack;

        this.socket.emit(send.event, payload, (...reply: unknown[]) => {
            this.events.onMessage({ ...messageOf(reply), event: send.event, replyTo: id });
        });
    }

    close(): void {
        if (this.current !== 'open' && this.current !== 'connecting') {
            return;
        }

        const wasOpen = this.current === 'open';

        this.setState('closing');

        if (wasOpen) {
            this.socket?.disconnect();

            return;
        }

        // The protocol fires no ending for a socket that never joined, and whoever waits for one
        // would wait for ever: the attempt it just dropped ends here, the way an aborted
        // websocket attempt ends. Its request in flight goes with it, not at the clock of the
        // handshake.
        this.dropAttempt();
        this.setState('closed');
        this.events.onClose(HANGUP_CLOSE_CODE, '');
    }

    dispose(): void {
        const socket = this.socket;
        const joining = this.current === 'connecting';

        this.socket = undefined;
        this.stopDeadline();
        socket?.removeAllListeners();
        socket?.disconnect();

        if (joining) {
            socket?.abort();
        }

        this.current = 'closed';
    }

    /**
     * The join answers to the handshake timeout as a whole: the protocol's own clock stops once
     * the engine opens, and a namespace that never answers would hold the attempt for as long as
     * the server cares to. Past it, the attempt fails the way the engine fails one of its own.
     * Every end of the attempt stops the clock, so one that runs out always finds it joining.
     */
    private armDeadline(socket: DialedSocket): void {
        this.deadline = setTimeout(() => {
            this.dropAttempt();
            this.handleError(new Error('timeout'));
        }, this.options.handshakeTimeoutMs ?? DEFAULT_HANDSHAKE_TIMEOUT_MS);

        socket.on('connect', () => {
            this.stopDeadline();
        });
        socket.on('connect_error', () => {
            this.stopDeadline();
        });
        socket.on('disconnect', () => {
            this.stopDeadline();
        });
    }

    private stopDeadline(): void {
        clearTimeout(this.deadline);
        this.deadline = undefined;
    }

    /**
     * Ends an attempt that has not opened, and silences it: what the protocol would still say of
     * it — a failed handshake after the end — is no news, and what is in flight is destroyed.
     */
    private dropAttempt(): void {
        const socket = this.socket;

        this.stopDeadline();
        socket?.removeAllListeners();
        socket?.disconnect();
        socket?.abort();
    }

    private setState(state: WsClientState): void {
        this.current = state;
        this.events.onState(state);
    }

    private handleDisconnect(reason: string): void {
        // The protocol says it twice of an attempt whose line broke before it joined: a failed
        // handshake and then an ending. It ended with the first, and a second would be retried too.
        if (this.current === 'closed') {
            return;
        }

        this.setState('closed');
        this.events.onClose(CLOSE_CODE_OF_REASON.get(reason) ?? HANGUP_CLOSE_CODE, reason);
    }

    /**
     * Its own retries are off, so a failed handshake is the end of the attempt, and the protocol
     * fires nothing after it: without this ending, an open waits for ever and a retry that finds
     * the server down is the last one. It ends the way a websocket that could not open ends.
     */
    private handleError(error: Error): void {
        this.setState('error');
        this.events.onError(error);
        this.setState('closed');
        this.events.onClose(HANGUP_CLOSE_CODE, '');
    }
}

/**
 * What an event carried as its arguments. When the server asks for an answer the protocol adds
 * its callback as the last one: that is the way to answer, not data of the event.
 */
function argumentsOf(raw: unknown[]): unknown[] {
    if (typeof raw.at(-1) === 'function') {
        return raw.slice(0, -1);
    }

    return raw;
}

/**
 * The arguments of an event or of an answer, as the frame the timeline reports. One argument
 * travels as it came: a string as text, bytes as binary, anything already parsed serialized back
 * to text. Any other count is the list of them, and says how many there were, so an event with
 * no data does not read as one whose data got lost. Nothing is dropped: none of it can be
 * circular, it crossed the wire.
 */
function messageOf(args: unknown[]): WsMessage {
    if (args.length === 1) {
        return singleOf(args[0]);
    }

    return listOf(args);
}

/** None or several: the list of them as text, and how many there were. */
function listOf(args: unknown[]): WsMessage {
    if (args.length === 0) {
        return { kind: 'text', data: '', args: 0 };
    }

    return { kind: 'text', data: JSON.stringify(args.map(shown)), args: args.length };
}

function singleOf(payload: unknown): WsMessage {
    if (typeof payload === 'string') {
        return { kind: 'text', data: payload };
    }

    if (payload instanceof Uint8Array) {
        return { kind: 'binary', data: new Uint8Array(payload) };
    }

    return { kind: 'text', data: JSON.stringify(payload) };
}

/** Bytes inside a list are told by their size: the list is text, and bytes are not. */
function shown(argument: unknown): unknown {
    if (argument instanceof Uint8Array) {
        return `[binary · ${String(argument.byteLength)} bytes]`;
    }

    return argument;
}

/**
 * What an emission puts on the wire. The window hands over text; when it was written as JSON
 * the server expects the value that text spells, as any other Socket.IO client sends it, and
 * not the string that spells it. Text that does not read as JSON leaves as the text it is:
 * nothing blocks the person, and a broken payload is a legitimate thing to send.
 */
function payloadOf(data: string, send: AsyncClientSend): unknown {
    if (send.json !== true) {
        return data;
    }

    try {
        return JSON.parse(data);
    } catch {
        return data;
    }
}
