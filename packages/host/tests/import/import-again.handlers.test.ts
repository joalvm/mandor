import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    importRepo,
    readPasarela,
    startImportWorkspace,
    stopImportWorkspace,
    type ImportWorkspace,
} from './support/import-workspace.js';

const repo = importRepo();

let workspace: ImportWorkspace;

beforeEach(async () => {
    workspace = await startImportWorkspace(repo);
});

afterEach(async () => {
    await stopImportWorkspace(workspace);
});

describe('importing the same document again', () => {
    it('plans every connection, folder and message it wrote as an update that changes nothing', async () => {
        await workspace.firstImport();

        const again = await workspace.plan(readPasarela());

        expect(again.ok).toBe(true);

        const entries = again.ok ? again.value.plan.entries : [];
        const written = entries.filter((entry) => entry.place !== 'collection');

        expect(written.length).toBeGreaterThan(0);
        expect(
            written.map(({ place, route, class: kind, selected, unchanged }) => ({
                place,
                route,
                kind,
                selected,
                unchanged,
            })),
        ).toEqual(
            written.map(({ place, route }) => ({
                place,
                route,
                kind: 'update',
                selected: true,
                unchanged: true,
            })),
        );
    });
});
