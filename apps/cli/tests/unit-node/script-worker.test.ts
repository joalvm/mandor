import { describe, expect, it } from 'vitest';

describe('the thread every script of a run goes into', () => {
    it('does nothing when the program loads it, since it has no parent to answer', async () => {
        await expect(import('../../src/script-worker.js')).resolves.toBeDefined();
    });
});
