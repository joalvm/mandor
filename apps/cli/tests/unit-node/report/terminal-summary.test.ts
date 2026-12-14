import { describe, expect, it } from 'vitest';

import { terminalSummary } from '../../../src/report/terminal-summary.js';
import { PASSED, RUN } from '../support/runs.js';
import { captured } from '../support/test-io.js';

describe('the sum of a run, once it ends', () => {
    it('tells the failures again, then the totals and the verdict', () => {
        const out = captured();

        terminalSummary(RUN, out);

        expect(out.text()).toBe(
            '\nFailures\n\n' +
                '✗ GET     Orders › List\n' +
                '    ✗ has items\n      expected 1, got 0\n' +
                '    request-unreachable: connect ECONNREFUSED\n' +
                '✗ broken  could not be read: not yaml\n' +
                '\n' +
                '  Requests  1 passed  1 failed  2 total\n' +
                '     Tests  1 passed  1 failed  2 total\n' +
                'Unreadable  1\n' +
                '  Duration  1.2 s\n' +
                '\n' +
                '✗ Failed\n',
        );
        expect(out.tones).toEqual(
            expect.arrayContaining([
                ['bold', 'Failures'],
                ['green', '1 passed'],
                ['red', '1 failed'],
                ['dim', '2 total'],
                ['red', 'Failed'],
            ]),
        );
    });

    it('tells a run that passed with no failures, its zeros dim', () => {
        const out = captured();

        terminalSummary(
            {
                ...RUN,
                steps: [PASSED],
                unreadable: [],
                totals: { requests: 1, failed: 0, tests: 1, testsFailed: 0, unverified: 0 },
                durationMs: 120,
                passed: true,
            },
            out,
        );

        expect(out.text()).toBe(
            '\n' +
                '  Requests  1 passed  0 failed  1 total\n' +
                '     Tests  1 passed  0 failed  1 total\n' +
                '  Duration  120 ms\n' +
                '\n' +
                '✓ Passed\n',
        );
        expect(out.tones).toContainEqual(['dim', '0 failed']);
        expect(out.tones).toContainEqual(['green', 'Passed']);
    });

    it.each([
        {
            stopped: 'bail' as const,
            line: 'Stopped at the first request that did not pass (--bail).',
        },
        {
            stopped: 'cancelled' as const,
            line: 'Cancelled: what ran is above, and the rest did not run.',
        },
    ])('says why the run stopped before its end: $stopped', ({ stopped, line }) => {
        const out = captured();

        terminalSummary({ ...RUN, stopped }, out);

        expect(out.text().endsWith(`✗ Failed\n${line}\n`)).toBe(true);
        expect(out.tones).toContainEqual(['yellow', line]);
    });
});
