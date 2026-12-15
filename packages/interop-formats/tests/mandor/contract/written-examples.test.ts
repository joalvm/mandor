import type { WorkspaceData } from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';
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

describe.each(PUBLISHED)(
    'the complete file of $app, as the contract publishes it',
    ({ app, complete, files }) => {
        it.each(files)('is what the format writes today, in %s', async (file) => {
            await expect(await writtenText(app, complete)).toMatchFileSnapshot(contractFile(file));
        });
    },
);
