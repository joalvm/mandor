import { fireAndForget } from '@mandor/shell';
import { useEffect, useEffectEvent } from 'react';

import { connectionsStore } from '../connections-store.js';
import { revivableConnections } from '../lib/revivable-connections.js';
import { toggleConnection } from '../lib/toggle-connection.js';
import { useWorkspaceScope } from './useWorkspaceScope.js';

/**
 * Opens again, when the network returns, the connections that ran out of tries while it was
 * gone. It asks nobody and tells nobody: the console of each connection already says it opened.
 *
 * Each connection loses its mark before it is dialled, so one return of the network is one
 * attempt, and a second one with no new drop in between has nothing left to open. Without a
 * workspace there is nothing to dial with, and the marks stay for the next return.
 */
export function useReviveOnReturn(): void {
    const scope = useWorkspaceScope();
    const revive = useEffectEvent(() => {
        if (scope === null) {
            return;
        }

        const store = connectionsStore.getState();

        for (const connection of revivableConnections(store)) {
            store.setRevivable(connection.id, false);
            fireAndForget(toggleConnection(connection, false, scope));
        }
    });

    useEffect(() => {
        window.addEventListener('online', revive);

        return () => {
            window.removeEventListener('online', revive);
        };
    }, []);
}
