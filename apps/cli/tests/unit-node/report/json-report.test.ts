import { rememberSessionSecrets } from '@mandor/runner';
import { describe, expect, it } from 'vitest';

import { jsonReport, runReportSchema } from '../../../src/report/json-report.js';
import { FOUR, RUN, SECRET, STRICT_FAILED } from '../support/runs.js';

describe('the json report', () => {
    it('is the run, read back whole, one line break at its end', () => {
        const text = jsonReport(RUN);

        expect(runReportSchema.parse(JSON.parse(text))).toEqual({ reportVersion: 1, ...RUN });
        expect(text.endsWith('}\n')).toBe(true);
    });

    /** A program reads the version first: a field added keeps it, one removed or changed raises it. */
    it('carries its version at the top, and what no test checked in its totals and its steps', () => {
        const text = jsonReport(FOUR);
        const report = runReportSchema.parse(JSON.parse(text));

        expect(text.startsWith('{\n  "reportVersion": 1,\n')).toBe(true);
        expect(report.totals).toEqual({
            requests: 4,
            failed: 2,
            tests: 2,
            testsFailed: 1,
            unverified: 2,
        });
        expect(report.steps.map(({ verified, failure }) => ({ verified, failure }))).toEqual([
            { verified: true, failure: null },
            { verified: true, failure: 'tests' },
            { verified: false, failure: null },
            { verified: false, failure: 'status' },
        ]);
    });

    it('names a GraphQL answer too large to check as why a strict step failed', () => {
        const unread = { ...STRICT_FAILED, status: 200, failure: 'graphql-unread' as const };
        const text = jsonReport({ ...RUN, steps: [unread] });

        expect(runReportSchema.parse(JSON.parse(text)).steps).toEqual([unread]);
        expect(text).toContain('"failure": "graphql-unread"');
    });

    it('hides every secret the run learned', () => {
        rememberSessionSecrets([SECRET]);

        const text = jsonReport({ ...RUN, unreadable: [{ id: 'a', name: 'a', message: SECRET }] });

        expect(text).not.toContain(SECRET);
        expect(text).toContain('[redacted]');
    });
});
