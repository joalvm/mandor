import { PUBLISHED_CONTRACT_REVISIONS, WORKSPACE_CONTRACT_REVISION } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { contractFile, contractFolder } from '../support/contract-file.js';

import { revisionSums, SUMS_FILE } from './support/revision-sums.js';

describe('the sums of the revision of the contract that is still being written', () => {
    /** Written by `npm run contract`, so the list follows the files until the revision goes out. */
    // skip-policy: a published revision is frozen and `-u` must not rewrite its sums; frozen-revision.test.ts compares them.
    it.skipIf(PUBLISHED_CONTRACT_REVISIONS.includes(WORKSPACE_CONTRACT_REVISION))(
        'are the sums of the files it holds today',
        async () => {
            await expect(
                revisionSums(contractFolder(WORKSPACE_CONTRACT_REVISION)),
            ).toMatchFileSnapshot(contractFile(SUMS_FILE));
        },
    );
});
