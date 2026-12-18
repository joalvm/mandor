import { shellStore } from '@mandor/shell';
import { allByPart, byPart } from '@mandor/ui/testing';
import { editorAt } from '@mandor/ui/testing/editors-in';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { composerEventsStore } from '../../../../src/renderer/events/composer-events-store.js';
import { connectionsStore } from '../../../../src/renderer/features/connections/index.js';
import { operationComposerStore } from '../../../../src/renderer/operation-composer/operation-composer-store.js';
import { mountConnectionPanel, mountGraphqlPanel } from './support/mount-connection-panel.js';
import { openComposerEvent } from './support/open-composer-event.js';

beforeEach(() => {
    composerEventsStore.getState().reset();
    operationComposerStore.getState().reset();
    connectionsStore.getState().reset();
    shellStore.getState().reset();
});

afterEach(() => {
    // The window goes first: resetting a store under a mounted panel is an update outside act.
    cleanup();

    composerEventsStore.getState().reset();
    operationComposerStore.getState().reset();
    connectionsStore.getState().reset();
    shellStore.getState().reset();
});

/** What the half of the event shows while the connection holds no event, by what it dials. */
describe('the half of the event of a connection', () => {
    it.each(['websocket', 'socketio'] as const)(
        'says what is missing on a %s connection with no event open',
        (transport) => {
            mountConnectionPanel(transport);

            expect(byPart('no-event-open')).toBeVisible();
            expect(allByPart('connection-operation')).toHaveLength(0);
        },
    );

    it('shows the editor of an operation on a GraphQL connection with no event open', async () => {
        // The editor of the operation loads apart: the test waits for the half before the editor.
        await mountGraphqlPanel();
        await editorAt(0);

        expect(byPart('connection-operation')).toBeVisible();
        expect(allByPart('no-event-open')).toHaveLength(0);
    });

    it.each(['websocket', 'graphql'] as const)(
        'lets an event that is open take the half of a %s connection',
        (transport) => {
            openComposerEvent('alpha');
            mountConnectionPanel(transport);

            expect(byPart('connection-event')).toBeVisible();
            expect(allByPart('connection-operation')).toHaveLength(0);
        },
    );
});

/** The name the event is emitted to is written in the trail, and only where the transport has one. */
describe('the event name in the trail of the half of an event', () => {
    it('writes it in the last stretch of a Socket.IO connection, from the name it has', () => {
        openComposerEvent('alpha');
        mountConnectionPanel('socketio');

        const field = screen.getByRole('textbox', { name: 'Event' });

        expect(field).toHaveValue('Saludo');

        fireEvent.change(field, { target: { value: 'Despedida' } });

        expect(screen.getByRole('textbox', { name: 'Event' })).toHaveValue('Despedida');
    });

    it.each(['websocket', 'graphql'] as const)('draws no field on a %s connection', (transport) => {
        openComposerEvent('alpha');
        mountConnectionPanel(transport);

        expect(screen.queryByRole('textbox', { name: 'Event' })).toBeNull();
    });

    /** What was typed for an event is not what the next one shows. */
    it('keeps a draft to the event it was typed for', () => {
        openComposerEvent('alpha');
        mountConnectionPanel('socketio');
        fireEvent.change(screen.getByRole('textbox', { name: 'Event' }), {
            target: { value: 'Despedida' },
        });
        act(() => {
            composerEventsStore.getState().select('alpha', {
                eventName: 'Otro',
                eventResource: 'mandor://demo/payments/item/message/otro',
                payload: '',
                payloadType: 'json',
                schema: '',
                expectAck: { enabled: false, timeoutMs: 10_000 },
            });
        });

        expect(screen.getByRole('textbox', { name: 'Event' })).toHaveValue('Otro');
    });
});

/** Every section of the event leads its rail with the send, and the ack where there is one. */
describe('the rail of the sections of an event', () => {
    function railNames(): (string | null)[] {
        return within(screen.getByRole('toolbar', { name: 'Editor actions' }))
            .getAllByRole('button')
            .map((button) => button.getAttribute('aria-label'));
    }

    it('leads with the send, then the ack on Socket.IO, then the tools of the editor', async () => {
        openComposerEvent('alpha');
        mountConnectionPanel('socketio');
        await editorAt(0);

        expect(railNames().slice(0, 3)).toEqual(['Send', 'Wait for ack', 'Language']);
        expect(screen.getByRole('button', { name: 'Wait for ack' })).toHaveAttribute(
            'aria-pressed',
            'false',
        );
    });

    it('leaves the ack out on a WebSocket connection', async () => {
        openComposerEvent('alpha');
        mountConnectionPanel('websocket');
        await editorAt(0);

        expect(railNames().slice(0, 2)).toEqual(['Send', 'Language']);
        expect(screen.queryByRole('button', { name: 'Wait for ack' })).toBeNull();
    });
});
