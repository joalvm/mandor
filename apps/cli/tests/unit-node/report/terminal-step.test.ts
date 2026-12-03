import { rememberSessionSecrets } from '@mandor/runner';
import { describe, expect, it } from 'vitest';

import { failureText, terminalStep } from '../../../src/report/terminal-step.js';
import { FAILED, PASSED, SECRET } from '../support/runs.js';
import { captured } from '../support/test-io.js';

describe('what the terminal tells of a request as it ends', () => {
    it('tells its method, names, status and time on one line; its tests and console under it', () => {
        const out = captured();

        terminalStep(PASSED, out);

        expect(out.text()).toBe(
            '✓ POST    Orders › Create  201 Created  12 ms\n' +
                '    ✓ is created\n' +
                '    log   created 42\n',
        );
        expect(out.tones).toEqual(
            expect.arrayContaining([
                ['bold', 'POST   '],
                ['green', '201 Created'],
                ['dim', '12 ms'],
                ['dim', 'log  '],
            ]),
        );
    });

    it('tells why a request failed: the test and its message, and the error', () => {
        const out = captured();

        terminalStep(FAILED, out);

        expect(out.text()).toBe(
            '✗ GET     Orders › List  —  3 ms\n' +
                '    ✗ has items\n      expected 1, got 0\n' +
                '    request-unreachable: connect ECONNREFUSED\n',
        );
        expect(out.tones).toContainEqual(['red', 'request-unreachable: connect ECONNREFUSED']);
    });

    it('keeps a line of the console that breaks in its column, its level toned', () => {
        const out = captured();

        terminalStep(
            {
                ...PASSED,
                method: null,
                logs: [
                    { level: 'error', text: 'first\nsecond' },
                    { level: 'warn', notice: 'secret-unreadable', params: { name: 'token' } },
                ],
            },
            out,
        );

        expect(out.text()).toContain(
            '✓         Orders › Create' +
                '  201 Created  12 ms\n' +
                '    ✓ is created\n' +
                '    error first\n          second\n' +
                '    warn  secret-unreadable name=token\n',
        );
        expect(out.tones).toContainEqual(['red', 'error']);
        expect(out.tones).toContainEqual(['yellow', 'warn ']);
    });

    it('hides every secret the run learned', () => {
        const out = captured();

        rememberSessionSecrets([SECRET]);
        terminalStep(
            {
                ...PASSED,
                trail: ['Orders', SECRET],
                logs: [{ level: 'log', text: `token ${SECRET}` }],
            },
            out,
        );

        expect(out.text()).toContain('Orders › [redacted]');
        expect(out.text()).toContain('token [redacted]');
        expect(out.text()).not.toContain(SECRET);
    });
});

describe('a failure told again at the end of a run', () => {
    it('keeps the tests that failed and the error, and leaves the rest out', () => {
        const out = captured();
        const step = {
            ...FAILED,
            tests: [{ name: 'answers', passed: true }, ...FAILED.tests],
            logs: [{ level: 'log' as const, text: 'noise' }],
        };

        expect(failureText(step, out)).toBe(
            '✗ GET     Orders › List\n' +
                '    ✗ has items\n      expected 1, got 0\n' +
                '    request-unreachable: connect ECONNREFUSED\n',
        );
    });
});
