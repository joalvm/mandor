import { createConnection, type Connection } from '@mandor/schema';
import { dropOriginState, shellStore } from '@mandor/shell';
import { editorAt, settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from 'zustand';
import type { ReactNode } from 'react';

import { ConnectionSettingsDialog } from '../../../../src/renderer/features/connections/components/dialog/ConnectionSettingsDialog.js';
import { connectionsStore } from '../../../../src/renderer/features/connections/connections-store.js';
import { AppProviders } from '../../support/app-providers.js';

const SCOPE = { workspaceId: 'events' };
const MARK = 'Unfinished JSON: the last valid params are used';

const GATEWAY: Connection = {
    ...createConnection({ id: 'gateway', name: 'Gateway', url: 'ws://localhost:3000' }),
    params: [{ enabled: true, key: 'room', value: '1' }],
};

/** What the collection does: it reads the connection from the store, where the dialog writes it. */
function Holder({ open }: { open: boolean }): ReactNode {
    const connection = useStore(connectionsStore, (state) =>
        state.connections.find((entry) => entry.id === GATEWAY.id),
    );

    if (connection === undefined) {
        return null;
    }

    return (
        <ConnectionSettingsDialog
            closeLabel="Close"
            connection={connection}
            onOpenChange={() => undefined}
            open={open}
            scope={SCOPE}
        />
    );
}

function section(name: string): HTMLElement {
    return screen.getByRole('option', { name });
}

/** The mark inside the entry of a section of the dialog, or nothing when the entry carries none. */
function markOf(name: string): HTMLElement | null {
    return within(section(name)).queryByRole('img', { name: MARK });
}

function storedParams(): string {
    return JSON.stringify(connectionsStore.getState().connections[0]?.params);
}

beforeEach(() => {
    window.localStorage.clear();
    connectionsStore.getState().reset();
    connectionsStore.getState().upsertConnection(GATEWAY);
});

afterEach(async () => {
    await settleEditorRuntime();
    cleanup();
    shellStore.getState().reset();
    connectionsStore.getState().reset();
    dropOriginState();
    window.localStorage.clear();
});

describe('the mark of a JSON that is not finished, in the column of the settings dialog', () => {
    it('stays on Params when the reader leaves with the braces open, and goes when they close', async () => {
        render(<Holder open />, { wrapper: AppProviders });

        fireEvent.click(section('Params'));
        expect(markOf('Params')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": 2, "page": ');
        fireEvent.click(section('Headers'));

        expect(markOf('Params')).toBeVisible();
        expect(markOf('Headers')).toBeNull();
        expect(storedParams()).toBe('[{"enabled":true,"key":"room","value":"1"}]');

        fireEvent.click(section('Params'));
        (await editorAt(0)).typeOver('{"room": 2, "page": 3}');
        fireEvent.click(section('Headers'));

        expect(markOf('Params')).toBeNull();
        expect(storedParams()).toBe(
            '[{"enabled":true,"key":"room","value":"2"},{"enabled":true,"key":"page","value":"3"}]',
        );
    });

    it('is no verdict of the connection: every section stays open and nothing is blocked', async () => {
        render(<Holder open />, { wrapper: AppProviders });

        fireEvent.click(section('Params'));
        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": ');

        expect(section('Headers')).toHaveAttribute('aria-selected', 'false');
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('keeps the text when the dialog closes and opens again while the connection stays open', async () => {
        const drawn = render(<Holder open />, { wrapper: AppProviders });

        fireEvent.click(section('Params'));
        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": 2,   "page": ');
        drawn.rerender(<Holder open={false} />);
        await settleEditorRuntime();
        drawn.rerender(<Holder open />);
        fireEvent.click(section('Params'));

        expect((await editorAt(0)).text()).toBe('{"room": 2,   "page": ');
        expect(markOf('Params')).toBeVisible();
    });
});
