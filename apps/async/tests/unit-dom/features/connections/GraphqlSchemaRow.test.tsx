import { defaultSavedGraphqlSchemas, windowBridge } from '@mandor/ipc/testing';
import { parseConnection, type Connection } from '@mandor/schema';
import { shellStore } from '@mandor/shell';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppProviders } from '../../support/app-providers.js';
import { flush } from '../../support/flush.js';
import { GraphqlSchemaRow } from '../../../../src/renderer/features/connections/components/dialog/GraphqlSchemaRow.js';

const ORDERS = { id: 'orders', name: 'Orders', sdl: 'type Query { order: ID }' };

function connectionOf(changes: Record<string, unknown> = {}): Connection {
    return parseConnection({
        environmentId: null,
        headers: [],
        id: 'feed',
        name: 'Feed',
        transport: 'graphql',
        url: 'wss://example.test/graphql',
        ...changes,
    });
}

function draw(connection: Connection, onChoose = vi.fn()) {
    render(
        <AppProviders>
            <GraphqlSchemaRow connection={connection} onChoose={onChoose} />
        </AppProviders>,
    );

    return onChoose;
}

beforeEach(() => {
    shellStore.getState().reset();
    shellStore.setState({ activeOriginId: 'demo', activeWorkspaceId: 'events' });
});

afterEach(() => {
    cleanup();
    shellStore.getState().reset();
});

describe('where the types of a GraphQL connection come from', () => {
    it('asks the server through the socket unless the connection names a saved schema', async () => {
        draw(connectionOf());
        await flush();

        expect(screen.getByText('Schema')).toBeVisible();
        expect(screen.getByRole('button', { name: 'Server introspection' })).toBeVisible();
    });

    it('reads the saved schema the connection names, and asks the server nothing', async () => {
        Object.assign(windowBridge().savedGraphqlSchemas, defaultSavedGraphqlSchemas([ORDERS]));
        draw(connectionOf({ graphql: { schema: 'orders' } }));
        await flush();

        expect(await screen.findByRole('button', { name: 'Orders' })).toBeVisible();
        expect(screen.queryByRole('button', { name: 'Refresh schema' })).toBeNull();
    });

    it('hands the choice of the person to whoever keeps the connection', async () => {
        Object.assign(windowBridge().savedGraphqlSchemas, defaultSavedGraphqlSchemas([ORDERS]));

        const onChoose = draw(connectionOf());

        await flush();
        fireEvent.pointerDown(screen.getByRole('button', { name: 'Server introspection' }), {
            button: 0,
            ctrlKey: false,
        });
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Orders' }));

        expect(onChoose).toHaveBeenCalledWith('orders');
    });

    it('draws nothing while the window works in no workspace', async () => {
        shellStore.setState({ activeWorkspaceId: null });
        draw(connectionOf());
        await flush();

        expect(screen.queryByText('Schema')).toBeNull();
    });
});
