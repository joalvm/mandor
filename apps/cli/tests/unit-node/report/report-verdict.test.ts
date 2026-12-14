import { describe, expect, it } from 'vitest';

import { jsonReport, runReportSchema } from '../../../src/report/json-report.js';
import { junitReport } from '../../../src/report/junit-report.js';
import { terminalStep } from '../../../src/report/terminal-step.js';
import { terminalSummary } from '../../../src/report/terminal-summary.js';
import { FOUR } from '../support/runs.js';
import { captured } from '../support/test-io.js';

/** How many times a piece of the XML opens: every `<` of a text or an attribute is escaped. */
function opened(xml: string, tag: string): number {
    return xml.split(`<${tag} `).length - 1;
}

describe('the verdict of a run, told by the terminal, the JSON and the JUnit', () => {
    const report = runReportSchema.parse(JSON.parse(jsonReport(FOUR)));
    const { requests, failed, unverified } = report.totals;

    it('counts the same requests that passed, that failed and that no test checked', () => {
        const out = captured();

        terminalSummary(FOUR, out);

        expect(out.text()).toContain(
            `${String(requests - failed)} passed  ${String(failed)} failed  ${String(requests)} total`,
        );
        expect(out.text()).toContain(`${String(unverified)} not verified`);
        expect(junitReport(FOUR).split('<property name="verified" value="false"/>')).toHaveLength(
            unverified + 1,
        );
        expect(junitReport(FOUR)).toContain(`errors="0" time="0.800">`);
        expect(failed).toBe(report.steps.filter((step) => !step.passed).length);
        expect(unverified).toBe(report.steps.filter((step) => !step.verified).length);
    });

    /** Each failed request has one failure in the JUnit: here no request has two tests that failed. */
    it('tells in the JUnit one failure for each request the JSON says failed', () => {
        const junit = junitReport(FOUR);

        expect(junit).toContain(`tests="6" failures="${String(failed)}"`);
        expect(opened(junit, 'failure')).toBe(failed);
        expect(opened(junit, 'failure type="status"')).toBe(
            report.steps.filter((step) => step.failure === 'status').length,
        );
        expect(opened(junit, 'failure type="test"')).toBe(
            report.steps.filter((step) => step.failure === 'tests').length,
        );
    });

    it('marks in the terminal each request by the verdict the JSON gives it', () => {
        const marks = report.steps.map((step) => {
            const out = captured();

            terminalStep(step, out);

            return { failure: step.failure, verified: step.verified, mark: out.text()[0] };
        });

        expect(marks).toEqual([
            { failure: null, verified: true, mark: '✓' },
            { failure: 'tests', verified: true, mark: '✗' },
            { failure: null, verified: false, mark: '○' },
            { failure: 'status', verified: false, mark: '✗' },
        ]);
    });
});
