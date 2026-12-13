import { shellStore } from '@mandor/shell';
import { allByPart, byPart } from '@mandor/ui/testing';
import { editorAt } from '@mandor/ui/testing/editors-in';
import { cleanup } from '@testing-library/react';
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
