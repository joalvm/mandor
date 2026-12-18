import { ItemProvider, itemResource } from '@mandor/collections';
import { success } from '@mandor/ipc';
import { dropOriginState, bridge, shellStore } from '@mandor/shell';
import { envStore } from '@mandor/env';
import { settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';

import { RequestPanel } from '../../../../src/renderer/features/requests/components/panel/RequestPanel.js';
import { requestsStore } from '../../../../src/renderer/features/requests/index.js';
import { AppProviders } from '../../support/app-providers.js';
import { expectBarToSayTheRows, type ParamsModel } from '../../support/params-json-checks.js';
import { PARAMS_COMMANDS } from '../../support/params-json-commands.js';

const RESOURCE = itemResource('Local', 'local', 'listar-pedidos');

/** A request with a little of everything a query holds: repeated keys, one off, a variable. */
const BODY = {
    kind: 'request',
    method: 'GET',
    name: 'listar pedidos',
    query: [
        { description: 'Página actual', enabled: true, key: 'page', value: '1' },
        { enabled: true, key: 'limit', value: '{{limit}}' },
        { description: 'Los cerrados', enabled: false, key: 'status', value: 'closed' },
        { enabled: true, key: 'tag', value: 'a' },
        { enabled: true, key: 'tag', value: 'b' },
        { enabled: true, key: 'filter[date][from]', value: '2026-01-01' },
    ],
    url: 'http://localhost/pedidos',
};

/** A fixed seed, so a property does not turn red without a change in the code. */
const FUZZ = { numRuns: 25, seed: 20_261_218 };

/** Opens the request as the window does, from the start, with nothing left by an earlier run. */
async function open(): Promise<void> {
    cleanup();
    requestsStore.getState().reset();
    shellStore.getState().reset();
    shellStore.getState().setOrigins([{ id: 'local', name: 'Local', kind: 'local' }]);
    shellStore.setState({ activeOriginId: 'local', activeWorkspaceId: 'local' });
    dropOriginState();
    envStore.getState().reset();
    render(
        <ItemProvider value={{ resource: RESOURCE, saved: undefined }}>
            <RequestPanel />
        </ItemProvider>,
        { wrapper: AppProviders },
    );
    await screen.findByRole('textbox', { name: 'URL' });
}

describe('the params of a request, written in the table, in the bar and in the JSON', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        window.localStorage.clear();
        vi.spyOn(window.mandor.collections, 'readItem').mockResolvedValue(success(BODY));
        vi.spyOn(bridge.collections, 'chain').mockResolvedValue(success([]));
    });

    afterEach(async () => {
        await settleEditorRuntime();
        cleanup();
        requestsStore.getState().reset();
        shellStore.getState().reset();
        dropOriginState();
        window.localStorage.clear();
    });

    it('agree after any sequence of steps: the bar, the rows and the text say one thing', async () => {
        await fc.assert(
            fc.property(fc.commands(PARAMS_COMMANDS, { maxCommands: 20 }), async (steps) => {
                await open();
                expectBarToSayTheRows(RESOURCE);
                await fc.asyncModelRun(
                    (): { model: ParamsModel; real: { resource: string } } => ({
                        model: { section: 'params', view: 'rows' },
                        real: { resource: RESOURCE },
                    }),
                    steps,
                );
            }),
            FUZZ,
        );
    });
});
