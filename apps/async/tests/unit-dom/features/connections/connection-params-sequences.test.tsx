import { createConnection, type Connection } from '@mandor/schema';
import { dropOriginState, originName, shellStore } from '@mandor/shell';
import { settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { useStore } from 'zustand';
import type { ReactNode } from 'react';

import { ConnectionSettingsDialog } from '../../../../src/renderer/features/connections/components/dialog/ConnectionSettingsDialog.js';
import { connectionsStore } from '../../../../src/renderer/features/connections/connections-store.js';
import { connectionResource } from '../../../../src/renderer/features/connections/lib/connection-resource.js';
import { AppProviders } from '../../support/app-providers.js';
import {
    expectUrlToSayTheRows,
    type ConnectionParamsModel,
} from '../../support/connection-params-checks.js';
import {
    CONNECTION_PARAMS_COMMANDS,
    type ConnectionParamsReal,
} from '../../support/connection-params-commands.js';

const SCOPE = { workspaceId: 'events' };

/** A connection with a little of everything a query holds: repeated keys, one off, a variable. */
const GATEWAY: Connection = {
    ...createConnection({ id: 'gateway', name: 'Gateway', url: 'ws://localhost:3000' }),
    params: [
        { description: 'Sala', enabled: true, key: 'room', value: '1' },
        { enabled: true, key: 'token', value: '{{token}}' },
        { description: 'Solo en pruebas', enabled: false, key: 'debug', value: '1' },
        { enabled: true, key: 'tag', value: 'a' },
        { enabled: true, key: 'tag', value: 'b' },
        { enabled: true, key: 'filter[date][from]', value: '2026-01-01' },
    ],
};

/** A fixed seed, so a property does not turn red without a change in the code. */
const FUZZ = { numRuns: 25, seed: 20_261_218 };

/** What the row of the connection does: it reads the connection from the store, where the dialog writes. */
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

/** Opens the dialog as the window does, from the start, with nothing left by an earlier run. */
function open(): ConnectionParamsReal {
    cleanup();
    connectionsStore.getState().reset();
    shellStore.getState().reset();
    dropOriginState();
    connectionsStore.getState().upsertConnection(GATEWAY);

    const drawn = render(<Holder open />, { wrapper: AppProviders });

    fireEvent.click(screen.getByRole('option', { name: 'Params' }));

    return {
        draw: (shown) => {
            drawn.rerender(<Holder open={shown} />);
        },
        resource: connectionResource(originName(), SCOPE.workspaceId, GATEWAY.id),
    };
}

describe('the params of a connection, written in the table and in the JSON of its dialog', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    afterEach(async () => {
        await settleEditorRuntime();
        cleanup();
        connectionsStore.getState().reset();
        shellStore.getState().reset();
        dropOriginState();
        window.localStorage.clear();
    });

    it('agree after any sequence of steps: the url, the rows and the text say one thing', async () => {
        await fc.assert(
            fc.property(
                fc.commands(CONNECTION_PARAMS_COMMANDS, { maxCommands: 20 }),
                async (steps) => {
                    const real = open();

                    expectUrlToSayTheRows();
                    await fc.asyncModelRun(
                        (): { model: ConnectionParamsModel; real: ConnectionParamsReal } => ({
                            model: { open: true, section: 'params', text: '', view: 'rows' },
                            real,
                        }),
                        steps,
                    );
                },
            ),
            FUZZ,
        );
    });
});
