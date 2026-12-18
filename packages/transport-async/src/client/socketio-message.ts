import type { WsMessage } from './ws-message.js';

/**
 * What an event carried as its arguments. When the server asks for an answer the protocol adds
 * its callback as the last one: that is the way to answer, not data of the event.
 */
export function argumentsOf(raw: unknown[]): unknown[] {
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
export function messageOf(args: unknown[]): WsMessage {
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
