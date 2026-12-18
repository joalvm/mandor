import { parseConnection, type Connection } from '@mandor/schema';
import { dropOriginState, shellStore } from '@mandor/shell';
import { editorAt, settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SettingsParamsSection } from '../../../../src/renderer/features/connections/components/dialog/SettingsParamsSection.js';
import type { ConnectionWrite } from '../../../../src/renderer/features/connections/lib/pending-connection-write.js';
import { AppProviders } from '../../support/app-providers.js';

const ROWS = [
    { key: 'room', value: '1', enabled: true },
    { key: 'draft', value: 'x', enabled: false },
];

function connectionOf(): Connection {
    return parseConnection({
        environmentId: null,
        headers: [],
        id: 'gateway',
        name: 'Gateway',
        params: ROWS,
        transport: 'websocket',
        url: 'wss://gateway.example/socket',
    });
}

/** What the dialog does: it holds the connection and writes into it what the section asks for. */
function Owner() {
    const [connection, setConnection] = useState(connectionOf);

    function write(changes: ConnectionWrite): void {
        setConnection((current) => ({ ...current, ...changes }));
    }

    return (
        <>
            <SettingsParamsSection
                connection={connection}
                environment={undefined}
                onConnectionChange={write}
                onVariablesChange={() => undefined}
                workspaceId="events"
            />
            <pre aria-label="Rows">
                {(connection.params ?? [])
                    .map((line) => `${line.enabled ? '' : '// '}${line.key}=${line.value}`)
                    .join('|')}
            </pre>
        </>
    );
}

function rows(): string {
    return screen.getByLabelText('Rows').textContent;
}

function prefer(view: string): void {
    window.localStorage.setItem(
        'mandor.preferences',
        JSON.stringify({ 'editor.paramsView': view }),
    );
}

beforeEach(() => {
    window.localStorage.clear();
});

afterEach(async () => {
    await settleEditorRuntime();
    cleanup();
    shellStore.getState().reset();
    dropOriginState();
    window.localStorage.clear();
});

describe('the params of a connection, as a table or as JSON', () => {
    it('open as the table, with a way to the JSON of the same rows under the url they compose', async () => {
        render(<Owner />, { wrapper: AppProviders });

        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(3);

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));

        expect((await editorAt(0)).text()).toBe('{\n    "room": 1,\n    // "draft": "x"\n}');
        expect(screen.getByText('wss://gateway.example/socket?room=1')).toBeVisible();
    });

    it('put the text in a box of its own, the one the connection parameters of GraphQL have', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        await editorAt(0);

        const box = document.querySelector('[data-part="connection-params-json"]');

        expect(box).toHaveClass('h-64', 'rounded-md', 'border', 'border-border-strong');
        expect(screen.getByRole('toolbar', { name: 'Editor actions' })).toBeVisible();
    });

    it('write the connection as the JSON reads, and nothing while it cannot be read', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));

        const editor = await editorAt(0);

        editor.typeOver('{"room": 2, "token": ');

        expect(rows()).toBe('room=1|// draft=x');
        expect(screen.getByRole('status')).toHaveTextContent(
            'The JSON is incomplete. The last version that could be read is in use.',
        );

        editor.typeOver('{"room": 2, "token": "t1", "tag": ["x", "y"]}');

        expect(rows()).toBe('room=2|token=t1|tag=x|tag=y');
        expect(screen.queryByRole('status')).toBeNull();
        expect(
            screen.getByText('wss://gateway.example/socket?room=2&token=t1&tag=x&tag=y'),
        ).toBeVisible();
    });

    it('go back to the table from the rail, and the rows are the ones that were typed', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": 3}');
        fireEvent.click(screen.getByRole('button', { name: 'View as table' }));

        expect(rows()).toBe('room=3');
        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(2);
    });

    it('keep the view and the text while the connection stays open', async () => {
        const first = render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": 1,   "draft": "x" ');
        first.unmount();
        await settleEditorRuntime();

        render(<Owner />, { wrapper: AppProviders });

        expect((await editorAt(0)).text()).toBe('{"room": 1,   "draft": "x" ');
    });

    it('open as JSON when the setting says so, and as the table when it says nothing a view is called', async () => {
        prefer('json');

        const first = render(<Owner />, { wrapper: AppProviders });

        await editorAt(0);
        first.unmount();
        await settleEditorRuntime();
        shellStore.getState().reset();
        dropOriginState();
        prefer('columns');

        render(<Owner />, { wrapper: AppProviders });

        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(3);
    });
});
