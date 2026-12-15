import { workspaceJsonSchemaText } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { contractFile } from '../support/contract-file.js';

describe('the contract of the workspace file, as it is published', () => {
    /** Written by `npm run contract`; a schema the code no longer produces fails here, in verify. */
    it('is the JSON Schema the code generates today, byte for byte', async () => {
        await expect(workspaceJsonSchemaText()).toMatchFileSnapshot(
            contractFile('workspace.schema.json'),
        );
    });
});
