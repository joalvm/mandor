import { describe, expect, it } from 'vitest';

import { argumentsOf, messageOf } from '../../src/client/socketio-message.js';

/** What the arguments of an event are made into, before the timeline sees them. */
describe('the frame of the arguments an event came with', () => {
    it('takes the callback the protocol appends out of them, and nothing else', () => {
        const answer = () => undefined;

        expect(argumentsOf([{ id: 1 }, answer])).toEqual([{ id: 1 }]);
        expect(argumentsOf([answer])).toEqual([]);
        expect(argumentsOf(['a', 'b'])).toEqual(['a', 'b']);
        expect(argumentsOf([])).toEqual([]);
    });

    it('keeps one argument as it came: text as text, bytes as bytes, a value as its JSON', () => {
        expect(messageOf(['hola'])).toEqual({ kind: 'text', data: 'hola' });
        expect(messageOf([{ id: 1 }])).toEqual({ kind: 'text', data: '{"id":1}' });
        expect(messageOf([null])).toEqual({ kind: 'text', data: 'null' });
        expect(messageOf([new Uint8Array([1, 2])])).toEqual({
            kind: 'binary',
            data: new Uint8Array([1, 2]),
        });
    });

    it('does not hand over the bytes it was given: the frame owns its own copy', () => {
        const bytes = new Uint8Array([1, 2]);
        const message = messageOf([bytes]);

        bytes[0] = 9;

        expect(message.data).toEqual(new Uint8Array([1, 2]));
    });

    it('says an event with no argument carried none, as an empty text', () => {
        expect(messageOf([])).toEqual({ kind: 'text', data: '', args: 0 });
    });

    it('makes several arguments a list of them, and counts them', () => {
        expect(messageOf(['created', { id: 1 }, 3])).toEqual({
            kind: 'text',
            data: '["created",{"id":1},3]',
            args: 3,
        });
    });

    it('names the bytes of a list by their size: the list is text', () => {
        expect(messageOf(['file', new Uint8Array(5)])).toEqual({
            kind: 'text',
            data: '["file","[binary · 5 bytes]"]',
            args: 2,
        });
    });
});
