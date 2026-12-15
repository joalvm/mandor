import { describe, expect, it } from 'vitest';

import { scriptsSkippedOf } from '../../../src/report/scripts-skipped-of.js';
import { FOUR, PASSED, RUN, UNVERIFIED } from '../support/runs.js';

describe('whether a run sent without scripts', () => {
    it('is no when every request ran its scripts', () => {
        expect(scriptsSkippedOf(RUN)).toBe(false);
        expect(scriptsSkippedOf(FOUR)).toBe(false);
    });

    it('is yes when the requests were sent without them', () => {
        const skipped = [PASSED, UNVERIFIED].map((step) => ({ ...step, scriptsSkipped: true }));

        expect(scriptsSkippedOf({ ...RUN, steps: skipped })).toBe(true);
    });

    it('is no for a run that sent nothing: there is no script it left out', () => {
        expect(scriptsSkippedOf({ ...RUN, steps: [] })).toBe(false);
    });
});
