import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    coverageClockFactor,
    coverageRunVariable,
    timeBudget,
} from '../../workspace/coverage-clock.mjs';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the clock of the coverage run (timeBudget)', () => {
    it('leaves a budget as written in every run but the coverage run', () => {
        vi.stubEnv(coverageRunVariable, '');

        expect(timeBudget(5_000)).toBe(5_000);
        expect(timeBudget(0)).toBe(0);
    });

    it('does not take any other value of the variable for the coverage run', () => {
        vi.stubEnv(coverageRunVariable, 'true');

        expect(timeBudget(5_000)).toBe(5_000);
    });

    it('stretches a budget by the factor in the run that marks itself', () => {
        vi.stubEnv(coverageRunVariable, '1');

        expect(timeBudget(5_000)).toBe(5_000 * coverageClockFactor);
        expect(coverageClockFactor).toBeGreaterThan(1);
    });
});
