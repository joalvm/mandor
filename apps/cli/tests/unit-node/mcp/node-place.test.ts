import { createWorkspace, type WorkspaceKind } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { connectionIdPlace, nodeIdOf, nodePlaceOf } from '../../../src/mcp/node-place.js';
import type { FoundWorkspace } from '../../../src/repos/repo-workspaces.js';

function found(origin: string, id: string, kind: WorkspaceKind = 'sync'): FoundWorkspace {
    return {
        repo: { origin, id: origin.toLowerCase(), root: `/repos/${origin}`, commits: true },
        workspace: createWorkspace({ id, name: id, kind }),
    };
}

const LOCAL = found('Local', 'payments');

const TEAM = found('Team', 'billing');

const CHAT = found('Local', 'chat', 'async');

describe('the ids the tools hand out for collections, folders and items', () => {
    it('spells an id as the workspace id and the path in it', () => {
        expect(nodeIdOf('payments', 'orders/create')).toBe('payments/orders/create');
    });

    it('finds the workspace and the path an id names', () => {
        expect(nodePlaceOf([LOCAL, TEAM], 'billing/invoices/list')).toEqual({
            found: TEAM,
            path: 'invoices/list',
            id: 'billing/invoices/list',
        });
    });

    it.each(['payments', '/orders', 'payments/'])('refuses %s, which names no node', (id) => {
        expect(() => nodePlaceOf([LOCAL], id)).toThrow('is no id');
    });

    /** The path is checked before a file is named from it: nothing outside a workspace is reached. */
    it.each(['payments/../escape', 'payments/orders/../../x'])(
        'refuses %s, which climbs out',
        (id) => {
            expect(() => nodePlaceOf([LOCAL], id)).toThrow();
        },
    );

    it('points at list_workspaces for a workspace id that is not served', () => {
        expect(() => nodePlaceOf([LOCAL], 'billing/x')).toThrow('list_workspaces');
    });

    /** Two origins with one workspace id means one was copied: the server is told which to serve. */
    it('refuses to guess between two origins that hold the same workspace id', () => {
        expect(() => nodePlaceOf([LOCAL, found('Team', 'payments')], 'payments/x')).toThrow(
            'Workspace "payments" is in 2 origins (Local, Team): ask the person to start the server on one, with --origin <name>.',
        );
    });
});

describe('the ids of connections', () => {
    it('finds a connection of Realtime by the id list_connections gives', () => {
        expect(connectionIdPlace([LOCAL, CHAT], 'chat/live')).toEqual({
            found: CHAT,
            path: 'live',
            id: 'chat/live',
        });
    });

    /** An item handed where a connection goes is told as an item, not as a broken file name. */
    it('refuses an item of Realtime, and anything of Request', () => {
        expect(() => connectionIdPlace([CHAT], 'chat/events/join')).toThrow(
            '"chat/events/join" is no connection. list_connections gives their ids.',
        );
        expect(() => connectionIdPlace([LOCAL], 'payments/orders')).toThrow('holds requests');
    });
});
