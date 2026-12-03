import { describe, expect, it } from 'vitest';

import { NameTakenError } from '../../src/index.js';
import { createUnlessTaken } from '../../src/import/create-unless-taken.js';

describe('creating the place an import lands on', () => {
    /** A second import of the same document finds its own folder there: that is no failure. */
    it('lets a place already there stand', async () => {
        await expect(
            createUnlessTaken(() => Promise.reject(new NameTakenError('demo/a'))),
        ).resolves.toBeUndefined();
    });

    it('answers for any other failure', async () => {
        await expect(
            createUnlessTaken(() => Promise.reject(new Error('disk full'))),
        ).rejects.toThrow('disk full');
    });
});
