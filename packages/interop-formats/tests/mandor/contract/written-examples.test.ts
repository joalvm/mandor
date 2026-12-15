import { readFileSync } from 'node:fs';

import type { WorkspaceData } from '@mandor/interop-core';
import {
    PUBLISHED_CONTRACT_REVISIONS,
    WORKSPACE_CONTRACT_REVISION,
    type WorkspaceKind,
} from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { FULL_ASYNC_WORKSPACE } from '../../conformance/full-async-workspace.js';
import { FULL_SYNC_WORKSPACE } from '../../conformance/full-sync-workspace.js';
import { contractFile } from '../support/contract-file.js';
import { writtenText } from '../support/written-text.js';

type Published = {
    app: WorkspaceKind;
    complete: WorkspaceData;
    /** The example a third party copies, and the complete case of the corpus: the same file. */
    files: readonly string[];
};

const PUBLISHED: readonly Published[] = [
    {
        app: 'sync',
        complete: FULL_SYNC_WORKSPACE,
        files: ['examples/request.mandor.yaml', 'conformance/valid/complete-sync.mandor.yaml'],
    },
    {
        app: 'async',
        complete: FULL_ASYNC_WORKSPACE,
        files: ['examples/realtime.mandor.yaml', 'conformance/valid/complete-async.mandor.yaml'],
    },
];

/**
 * Whether the revision this build writes is still open. Once it is published its examples stay
 * the ones it went out with: the sample is test data and keeps growing, and a better example is a
 * new revision somebody decides to publish, never one the sample forces.
 */
const OPEN = !PUBLISHED_CONTRACT_REVISIONS.includes(WORKSPACE_CONTRACT_REVISION);

describe.each(PUBLISHED)(
    'the complete file of $app, as the contract publishes it',
    ({ app, complete, files }) => {
        // skip-policy: a published revision keeps the files it went out with; frozen-revision.test.ts holds them, and the corpus test reads them.
        it.skipIf(!OPEN)('is what the format writes today', async () => {
            const written = await writtenText(app, complete);

            for (const file of files) {
                await expect(written).toMatchFileSnapshot(contractFile(file));
            }
        });

        it('is one file: the example a third party copies is the complete case of the corpus', () => {
            const [example, ...cases] = files.map((file) =>
                readFileSync(contractFile(file), 'utf8'),
            );

            expect(cases).toEqual(cases.map(() => example));
        });
    },
);
