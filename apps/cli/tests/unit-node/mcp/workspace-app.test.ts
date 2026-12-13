import { createWorkspace } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { assertApp } from '../../../src/mcp/workspace-app.js';
import type { FoundWorkspace } from '../../../src/repos/repo-workspaces.js';

const REPO = { origin: 'Local', id: 'local', root: '/repos/local', commits: true };

const PAYMENTS: FoundWorkspace = {
    repo: REPO,
    workspace: createWorkspace({ id: 'payments', name: 'Payments', kind: 'sync' }),
};

const CHAT: FoundWorkspace = {
    repo: REPO,
    workspace: createWorkspace({ id: 'chat', name: 'Chat', kind: 'async' }),
};

describe('the app a tool writes for', () => {
    it('lets a tool write in a workspace of its own app', () => {
        expect(() => {
            assertApp(PAYMENTS, 'request');
            assertApp(CHAT, 'realtime');
        }).not.toThrow();
    });

    /** The refusal says what the workspace holds, so the agent picks the tool that fits. */
    it('refuses the other app, saying what the workspace holds', () => {
        expect(() => {
            assertApp(PAYMENTS, 'realtime');
        }).toThrow('"Payments" is a workspace of Mandor Request: it holds requests.');
        expect(() => {
            assertApp(CHAT, 'request');
        }).toThrow(
            '"Chat" is a workspace of Mandor Realtime: it holds messages and GraphQL operations, and connections beside them.',
        );
    });
});
