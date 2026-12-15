import { describe, expect, it } from 'vitest';

import { terminalSummary } from '../../../src/report/terminal-summary.js';
import { FOUR, PASSED, RUN, UNVERIFIED } from '../support/runs.js';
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

    it('says how many requests no test checked, though the run passed', () => {
        const out = captured();

        terminalSummary(
            {
                ...RUN,
                steps: [PASSED, UNVERIFIED],
                unreadable: [],
                totals: { requests: 2, failed: 0, tests: 1, testsFailed: 0, unverified: 1 },
                durationMs: 120,
                passed: true,
            },
            out,
        );

        expect(out.text()).toBe(
            '\n' +
                '  Requests  2 passed  0 failed  2 total\n' +
                '     Tests  1 passed  0 failed  1 total\n' +
                '  Duration  120 ms\n' +
                '\n' +
                '○ 1 not verified: no test checked it.\n' +
                '\n' +
                '✓ Passed\n',
        );
        expect(out.tones).toContainEqual(['yellow', '○ 1 not verified: no test checked it.']);
    });

    it('tells the failures of a strict run, and counts the requests no test checked', () => {
        const out = captured();

        terminalSummary(FOUR, out);

        expect(out.text()).toBe(
            '\nFailures\n\n' +
                '✗ GET     Orders › Get\n' +
                '    ✗ has the id\n      expected 42, got 41\n' +
                '✗ DELETE  Orders › Delete\n' +
                '    HTTP 500, no test checked it\n' +
                '\n' +
                '  Requests  2 passed  2 failed  4 total\n' +
                '     Tests  1 passed  1 failed  2 total\n' +
                '  Duration  800 ms\n' +
                '\n' +
                '○ 2 not verified: no test checked them.\n' +
                '\n' +
                '✗ Failed\n',
        );
    });

    /** With `--no-scripts` no test ran: every request is not verified, and the run says why. */
    it('says the scripts were skipped, under what no test checked', () => {
        const out = captured();
        const steps = [PASSED, UNVERIFIED].map((step) => ({
            ...step,
            tests: [],
            verified: false,
            scriptsSkipped: true,
        }));

        terminalSummary(
            {
                ...RUN,
                steps,
                unreadable: [],
                totals: { requests: 2, failed: 0, tests: 0, testsFailed: 0, unverified: 2 },
                passed: true,
            },
            out,
        );

        expect(out.text()).toContain(
            '○ 2 not verified: no test checked them.\n' +
                'Scripts were skipped: no test ran.\n' +
                '\n' +
                '✓ Passed\n',
        );
        expect(out.tones).toContainEqual(['yellow', 'Scripts were skipped: no test ran.']);
    });

    it('tells nothing of it when every request was checked and the scripts ran', () => {
        const out = captured();

        terminalSummary(RUN, out);

        expect(out.text()).not.toContain('not verified');
        expect(out.text()).not.toContain('skipped');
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
