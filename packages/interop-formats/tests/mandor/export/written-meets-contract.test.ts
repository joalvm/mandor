import { documentRootOf, type WorkspaceData } from '@mandor/interop-core';
import { workspaceDocumentSchema, type WorkspaceKind } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { mandorFormatFor } from '../../../src/index.js';
import { FULL_ASYNC_WORKSPACE } from '../../conformance/full-async-workspace.js';
import { FULL_SYNC_WORKSPACE } from '../../conformance/full-sync-workspace.js';
import { ASYNC_WORKSPACE, SYNC_WORKSPACE } from '../support/sample-workspace.js';

const EMPTY: WorkspaceData = {
    name: 'Vacío',
    connections: [],
    environments: [],
    globals: [],
    docs: [],
    collections: [],
};

type Written = { app: WorkspaceKind; complete: WorkspaceData; small: WorkspaceData };

/** What each app writes: its complete sample and its small one; the empty workspace is the same for both. */
const WRITTEN: readonly Written[] = [
    { app: 'sync', complete: FULL_SYNC_WORKSPACE, small: SYNC_WORKSPACE },
    { app: 'async', complete: FULL_ASYNC_WORKSPACE, small: ASYNC_WORKSPACE },
];

/** The text the format of an app writes for a workspace, as the file a person would open. */
async function textWritten(app: WorkspaceKind, data: WorkspaceData): Promise<string> {
    const codec = await mandorFormatFor(app).load();
    const [file] = codec.documentsOf(data);

    if (file === undefined) {
        throw new Error('the format wrote no file');
    }

    return codec.textOf(file.document);
}

/** What the contract finds wrong in a text, each as the path of the field and what is wrong with it. */
function problemsOf(text: string): string[] {
    const read = workspaceDocumentSchema.safeParse(documentRootOf(text));

    if (read.success) {
        return [];
    }

    return read.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
}

describe.each(WRITTEN)('what the format of $app writes', ({ app, complete, small }) => {
    it.each([
        ['complete', complete],
        ['small', small],
        ['empty', EMPTY],
    ])('meets the contract of its own file, for the %s workspace', async (_, data) => {
        expect(problemsOf(await textWritten(app, data))).toEqual([]);
    });

    it('writes a file that says it is of its own app', async () => {
        expect(documentRootOf(await textWritten(app, small))?.['app']).toBe(app);
    });
});

describe('the contract used as the proof', () => {
    it('finds what is wrong in a file that does not meet it, or the rest would prove nothing', async () => {
        const written = await textWritten('sync', SYNC_WORKSPACE);
        const text = written.replace('kind: request', 'kind: note');

        expect(text).not.toBe(written);
        expect(problemsOf(text)).toEqual([expect.stringMatching(/^collections\.0\./u) as string]);
    });
});
