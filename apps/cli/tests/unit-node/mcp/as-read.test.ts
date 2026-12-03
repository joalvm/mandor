import { ChangedOnDiskError } from '@mandor/store-fs';
import { describe, expect, it } from 'vitest';

import { asRead } from '../../../src/mcp/as-read.js';

describe('an edit made from what an agent read', () => {
    it('answers what the edit answers', async () => {
        await expect(asRead('payments/a', () => Promise.resolve(42))).resolves.toBe(42);
    });

    /** The agent is told what to do next, not that a file it never saw changed. */
    it('tells a file saved since as a read to do again, keeping the cause', async () => {
        const changed = new ChangedOnDiskError('/repo/workspaces/payments/a.yaml');
        const refused = asRead('payments/a', () => Promise.reject(changed));

        await expect(refused).rejects.toThrow(
            '"payments/a" is not what you read: it changed since, or it is gone. Read it again for its new hash, and retry.',
        );
        await expect(refused).rejects.toHaveProperty('cause', changed);
        await expect(refused).rejects.not.toThrow('/repo');
    });

    it('lets any other failure through as it is', async () => {
        const failed = new Error('disk full');

        await expect(asRead('payments/a', () => Promise.reject(failed))).rejects.toBe(failed);
    });
});
