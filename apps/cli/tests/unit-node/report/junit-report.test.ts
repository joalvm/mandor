import { type CollectionRunStep, rememberSessionSecrets } from '@mandor/runner';
import { describe, expect, it } from 'vitest';

import { junitReport } from '../../../src/report/junit-report.js';
import { FAILED, PASSED, RUN, SECRET } from '../support/runs.js';

describe('the junit report', () => {
    it('counts the requests, their tests and what could not be read', () => {
        const text = junitReport(RUN);

        expect(
            text.startsWith(
                '<?xml version="1.0" encoding="UTF-8"?>\n<testsuites name="mandor" tests="5" failures="1" errors="2" time="1.234">\n',
            ),
        ).toBe(true);
        expect(text.endsWith('</testsuites>\n')).toBe(true);
    });

    it('tells each request as a suite: the request, each of its tests, and what its scripts wrote', () => {
        expect(junitReport(RUN)).toContain(
            '  <testsuite name="Orders › Create" tests="2" failures="0" errors="0" time="0.012">\n' +
                '    <testcase name="Create" classname="Orders › Create" time="0.012"/>\n' +
                '    <testcase name="is created" classname="Orders › Create" time="0.000"/>\n' +
                '    <system-out>[log] created 42\n</system-out>\n' +
                '  </testsuite>\n',
        );
    });

    it('writes no system-out for a request whose scripts wrote nothing', () => {
        expect(junitReport({ ...RUN, steps: [FAILED], unreadable: [] })).not.toContain(
            'system-out',
        );
    });

    it('tells a notice of the run by its code and values, escaped and with no secret', () => {
        rememberSessionSecrets([SECRET]);

        const logs: CollectionRunStep['logs'] = [
            { level: 'warn', notice: 'secret-unreadable', params: { name: 'token' } },
            { level: 'error', text: `<${SECRET}>` },
        ];

        expect(junitReport({ ...RUN, steps: [{ ...PASSED, logs }] })).toContain(
            '<system-out>[warn] secret-unreadable name=token\n[error] &lt;[redacted]&gt;\n</system-out>',
        );
    });

    it('tells a failed test as a failure, and a request with no answer as an error', () => {
        const text = junitReport(RUN);

        expect(text).toContain(
            '      <error type="request-unreachable" message="connect ECONNREFUSED">connect ECONNREFUSED</error>\n',
        );
        expect(text).toContain(
            '      <failure type="test" message="expected 1, got 0">expected 1, got 0</failure>\n',
        );
    });

    it('tells what could not be read as errors of a suite of its own, and none when all was read', () => {
        expect(junitReport(RUN)).toContain(
            '  <testsuite name="unreadable" tests="1" failures="0" errors="1" time="0.000">\n' +
                '    <testcase name="broken" classname="orders/broken" time="0.000">\n' +
                '      <error type="unreadable" message="not yaml">not yaml</error>\n',
        );
        expect(junitReport({ ...RUN, unreadable: [] })).not.toContain('unreadable');
    });

    it('escapes every name, and hides every secret before it', () => {
        rememberSessionSecrets([SECRET]);

        const text = junitReport({
            ...RUN,
            steps: [{ ...PASSED, name: `<${SECRET}> & co` }],
            unreadable: [],
        });

        expect(text).toContain('<testcase name="&lt;[redacted]&gt; &amp; co"');
        expect(text).not.toContain(SECRET);
    });
});
