import { createWorkspace, type WorkspaceKind } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { servedWorkspace } from '../../../src/mcp/served-workspace.js';
import type { FoundWorkspace } from '../../../src/repos/repo-workspaces.js';

function found(origin: string, id: string, kind: WorkspaceKind = 'sync'): FoundWorkspace {
    return {
        repo: { origin, id: origin.toLowerCase(), root: `/repos/${origin}`, commits: true },
        workspace: createWorkspace({ id, name: 'Payments', kind }),
    };
}

const LOCAL = found('Local', 'payments');

describe('the workspace a tool names', () => {
    it('finds it by the name the app shows, or by its id', () => {
        expect(servedWorkspace([LOCAL], 'Payments')).toBe(LOCAL);
        expect(servedWorkspace([LOCAL], 'payments')).toBe(LOCAL);
    });

    it('points at list_workspaces for a name no workspace has', () => {
        expect(() => servedWorkspace([LOCAL], 'Billing')).toThrow(
            'No workspace is named "Billing". list_workspaces tells the ones there are.',
        );
    });

    /** A write never guesses: each one is told with the id that names it alone. */
    it('refuses a name two workspaces share, telling each with its id, app and origin', () => {
        const chat = found('Team', 'payments-rt', 'async');

        expect(() => servedWorkspace([LOCAL, chat], 'Payments')).toThrow(
            '"Payments" names 2 workspaces. Pass the id of one: payments (Payments, Request, origin Local); payments-rt (Payments, Realtime, origin Team).',
        );
    });
});
