import { ROOT_GROUP_ID } from '@mandor/ipc';
import { shellStore } from '@mandor/shell';
import type { ConnectionTransport } from '@mandor/schema';
import { render } from '@testing-library/react';

import { ConnectionPanel } from '../../../../../src/renderer/features/connections/components/panel/ConnectionPanel.js';
import { connectionsStore } from '../../../../../src/renderer/features/connections/index.js';
import { AppProviders } from '../../../support/app-providers.js';

const RESOURCE = 'mandor://demo/payments/connection/alpha';

/**
 * Opens the tab of one connection of the given transport and draws its panel: the window the
 * half of the event is looked at in. The connection is `alpha`, in the workspace `payments`.
 */
export function mountConnectionPanel(transport: ConnectionTransport): void {
    shellStore.getState().setOrigins([{ id: 'local', name: 'Local', kind: 'local' }]);
    shellStore.setState({ activeOriginId: 'local', activeWorkspaceId: 'payments' });
    shellStore.getState().openTab(ROOT_GROUP_ID, {
        id: 'alpha',
        kind: 'connection',
        resource: RESOURCE,
    });
    connectionsStore.getState().upsertConnection({
        environmentId: null,
        headers: [],
        id: 'alpha',
        name: 'Gateway',
        transport,
        url: 'wss://example.test/graphql',
    });
    render(<ConnectionPanel connectionId="alpha" resource={RESOURCE} />, {
        wrapper: AppProviders,
    });
}
