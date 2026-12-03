import { writeFile } from 'node:fs/promises';
import { relative } from 'node:path';

import { createWorkspace, workspaceFile } from '@mandor/store-fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { repoWorkspaces } from '../../../src/repos/repo-workspaces.js';
import { type CliFixture, startCliFixture } from '../support/cli-fixture.js';
import { captured } from '../support/test-io.js';

let fixture: CliFixture;

beforeEach(async () => {
    fixture = await startCliFixture();
});

afterEach(async () => {
    await fixture.stop();
});

describe('the workspaces of the repos', () => {
    it('reads every workspace of every repo, each with its repo', async () => {
        const request = { origin: 'Local', id: 'local', root: fixture.root, commits: true };
        const realtime = {
            origin: 'Local',
            id: 'local',
            root: fixture.realtimeRoot,
            commits: true,
        };

        const found = await repoWorkspaces([request, realtime], captured());

        expect(found.map(({ repo, workspace }) => [repo.root, workspace.id])).toEqual([
            [fixture.root, 'payments'],
            [fixture.realtimeRoot, 'chat'],
        ]);
    });

    /** A broken file costs its workspace, not the command: it is told, and the rest is read. */
    it('tells a workspace it could not read by its place in the repo, and goes on', async () => {
        const err = captured();
        const file = workspaceFile(fixture.root, 'broken');

        await createWorkspace(fixture.root, { id: 'broken', name: 'Broken', kind: 'sync' });
        await writeFile(file, 'name: [unclosed\n');

        const found = await repoWorkspaces(
            [{ origin: 'Local', id: 'local', root: fixture.root, commits: true }],
            err,
        );

        expect(found.map(({ workspace }) => workspace.id)).toEqual(['payments']);
        expect(err.text()).toContain(`warning: Local: ${relative(fixture.root, file)}: `);
        expect(err.tones).toContainEqual(['yellow', 'warning']);
    });
});
