import { describe, expect, it } from 'vitest';

import { E2E_CONFIG, e2eConfigOf } from '../../workspace/e2e-config.mjs';

const ASYNC_SPECS = new URL('../../../apps/async/tests/e2e/', import.meta.url);

describe('the end-to-end run every app shares (E2E_CONFIG)', () => {
    it('runs the tests of tests/e2e one at a time, because each one launches the app', () => {
        expect(E2E_CONFIG.testDir).toBe('tests/e2e');
        expect(E2E_CONFIG.workers).toBe(1);
        expect(E2E_CONFIG.fullyParallel).toBe(false);
    });

    it('gives a whole flow more room than one assertion', () => {
        expect(E2E_CONFIG.timeout).toBeGreaterThan(E2E_CONFIG.expect.timeout);
    });

    it('spends at most one retry and three failures, and only where a runner bills by the minute', () => {
        expect(E2E_CONFIG.retries).toBe(process.env['CI'] === undefined ? 0 : 1);
        expect(E2E_CONFIG.maxFailures).toBe(process.env['CI'] === undefined ? 0 : 3);
    });

    it('runs every spec when no part is named, as a person on their own machine does', () => {
        expect(e2eConfigOf('sync', {})).toBe(E2E_CONFIG);
        expect(E2E_CONFIG).not.toHaveProperty('testMatch');
    });

    it('names the spec files of the part it is given, which together are all of them', () => {
        const parts = ['1/2', '2/2'].map(
            (part) => e2eConfigOf('async', { MANDOR_E2E_SHARD: part }, ASYNC_SPECS).testMatch,
        );

        expect(parts[0].length).toBeGreaterThan(0);
        expect(parts[1].length).toBeGreaterThan(0);
        expect(new Set([...parts[0], ...parts[1]]).size).toBe(parts[0].length + parts[1].length);
    });

    it('refuses a part that is not one', () => {
        expect(() => e2eConfigOf('async', { MANDOR_E2E_SHARD: '3/2' }, ASYNC_SPECS)).toThrow(
            RangeError,
        );
    });
});
