import { MessagesProvider } from '@mandor/i18n';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ConnectionMessageRow } from '../../../src/renderer/activity/components/row/ConnectionMessageRow.js';
import { messageEntryOf } from '../support/activity-entries.js';

type RecordExtra =
    | { event?: string; replyTo?: string; elapsedMs?: number; args?: number; lateReply?: boolean }
    | { replyTo: string; timedOut: true; event?: string }
    | { binary: true };

function entryOf(data: string, extra?: RecordExtra) {
    return messageEntryOf({ data, ...extra });
}

function draw(data: string, extra?: Parameters<typeof entryOf>[1]) {
    return render(
        <MessagesProvider preferences={{ language: 'es' }}>
            <ConnectionMessageRow entry={entryOf(data, extra)} />
        </MessagesProvider>,
    );
}

describe('one row of the timeline', () => {
    it('names the direction with the arrow, and nothing else', () => {
        draw('hola');

        expect(screen.getByRole('img', { name: 'Recibido' })).toBeVisible();
        expect(screen.queryByRole('img', { name: 'Enviado' })).toBeNull();
    });

    /** A frame that answers an operation nobody named is still of an operation: the row says so. */
    it('calls the frame of an operation nobody named an anonymous operation', () => {
        render(
            <MessagesProvider preferences={{ language: 'es' }}>
                <ConnectionMessageRow
                    entry={messageEntryOf({ graphql: { message: 'next', operationId: 'op-1' } })}
                />
            </MessagesProvider>,
        );

        expect(screen.getByText('Operación anónima')).toHaveAttribute('data-part', 'activity-name');
    });

    it('names the frame after its operation when it has one, and never calls it anonymous', () => {
        render(
            <MessagesProvider preferences={{ language: 'es' }}>
                <ConnectionMessageRow
                    entry={messageEntryOf({
                        graphql: { message: 'next', operationId: 'op-1' },
                        origin: 'Tick',
                    })}
                />
            </MessagesProvider>,
        );

        expect(screen.getByText('Tick')).toBeVisible();
        expect(screen.queryByText('Operación anónima')).toBeNull();
    });

    /** The server spoke after the stop: the row says so, beside the name the operation had. */
    it('says «after stop» on a frame that came after its operation ended', () => {
        render(
            <MessagesProvider preferences={{ language: 'es' }}>
                <ConnectionMessageRow
                    entry={messageEntryOf({
                        graphql: { message: 'next', operationId: 'op-1' },
                        late: true,
                        origin: 'Tick',
                    })}
                />
            </MessagesProvider>,
        );

        expect(screen.getByText('Tick')).toBeVisible();
        expect(screen.getByText('después de detener')).toHaveAttribute(
            'data-part',
            'activity-late',
        );
    });

    it('says nothing of a stop on a frame of an operation that is still alive', () => {
        draw('hola');

        expect(screen.queryByText('después de detener')).toBeNull();
    });

    it('carries the time and the size of the frame', () => {
        draw('hola');

        expect(screen.getByRole('time')).toBeInTheDocument();
        expect(screen.getByText('4 B')).toBeInTheDocument();
    });

    /** A payload of two lines must never stretch the row: the row is one line, always. */
    it('previews the payload on a single line, however many it has', () => {
        draw('primera línea\nsegunda línea');

        const preview = screen.getByText(/primera línea/u);

        expect(preview).toHaveAttribute('data-part', 'activity-preview');
        expect(preview).toHaveClass('truncate');
        expect(preview.textContent).not.toContain('segunda');
    });

    /** Three columns: the arrow, the middle that names and previews the frame, time and weight. */
    it('sits the middle column between the arrow and the time, taking the room left over', () => {
        draw('hola');

        const middle = screen.getByText('hola').parentElement;
        const row = middle?.parentElement;
        const columns = row ? [...row.children] : [];

        expect(columns[0]).toHaveAttribute('data-part', 'activity-direction');
        expect(columns[1]).toHaveAttribute('data-part', 'activity-middle');
        expect(columns.at(-2)).toHaveAttribute('dateTime');
        expect(columns.at(-1)).toHaveTextContent('B');
    });

    it('goes before the payload the name of the event that carried the frame', async () => {
        draw('{"value":1}', { event: 'chat:message' });
        await act(() => Promise.resolve());

        expect(screen.getByText('chat:message')).toBeVisible();
    });

    /** Nothing came with the event: an empty preview alone would read as a payload that got lost. */
    it('says an event arrived with no data, beside its name', () => {
        draw('', { event: 'ping', args: 0 });

        expect(screen.getByText('sin datos')).toHaveAttribute('data-part', 'activity-args');
        expect(screen.getByText('ping')).toBeVisible();
    });

    it('counts the arguments of an event that carried several', () => {
        draw('["created",{"id":1}]', { event: 'order', args: 2 });

        expect(screen.getByText('2 argumentos')).toHaveAttribute('data-part', 'activity-args');
    });

    it('says nothing of the arguments of an event that carried one', () => {
        draw('{"id":1}', { event: 'order' });

        expect(screen.queryByText(/argumento|sin datos/u)).toBeNull();
    });

    it('says nothing about events when the transport carries none', () => {
        draw('hola');

        const middle = screen.getByText('hola').parentElement;

        expect(middle?.querySelector('[data-part="activity-event"]')).toBeNull();
    });

    /** The base64 the frame travelled in is not what arrived: the row shows the bytes. */
    it('previews a frame that never was text as the bytes it opens with', () => {
        draw('AAEC/w==', { binary: true });

        expect(screen.getByText('00 01 02 FF')).toHaveAttribute('data-part', 'activity-preview');
    });

    it('draws the answer indented under its emission, with the time it took', () => {
        draw('hola', { replyTo: 'ack-1', elapsedMs: 132 });

        const row = screen.getByText('hola').closest('[data-part="activity-row"]');

        expect(row).toHaveAttribute('data-reply', 'true');
        expect(screen.getByText('132 ms')).toBeVisible();
    });

    /** The server answered after the wait ran out: the answer says so beside the time it took. */
    it('marks an answer that came after its wait ran out, beside its time', () => {
        draw('hola', { replyTo: 'ack-1', elapsedMs: 5_400, lateReply: true });

        expect(screen.getByText('tardía')).toHaveAttribute('data-part', 'activity-ack-late');
        expect(screen.getByText('5400 ms')).toBeVisible();
    });

    it('says nothing of a late answer on one that came in time, or on the wait that ran out', () => {
        draw('hola', { replyTo: 'ack-1', elapsedMs: 132 });
        draw('', { replyTo: 'ack-2', timedOut: true, event: 'chat:message' });

        expect(screen.queryByText('tardía')).toBeNull();
    });

    it('wears the fault of the timeline when the wait ran out unanswered', () => {
        draw('', { replyTo: 'ack-1', timedOut: true, event: 'chat:message' });

        const row = screen
            .getByText('chat:message — Ack sin respuesta')
            .closest('[data-part="activity-row"]');

        expect(row).toHaveAttribute('data-reply', 'fault');
    });
});
