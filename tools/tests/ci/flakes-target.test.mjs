import { describe, expect, it } from 'vitest';

import { askedOf, DEFAULT_REPEAT, FlakesTargetError, targetOf } from '../../ci/flakes-target.mjs';

const E2E_SPEC = 'apps/async/tests/e2e/reconnect-path.spec.ts';
const VITEST_SPEC = 'packages/host/tests/repo/commit-scheduler.test.ts';

function present() {
    return true;
}

describe('what a manual run asks for (askedOf)', () => {
    it('reads the path and the count from the inputs', () => {
        expect(
            askedOf({
                eventName: 'workflow_dispatch',
                spec: E2E_SPEC,
                repeat: '50',
                commitMessage: '',
            }),
        ).toEqual({ spec: E2E_SPEC, repeat: '50' });
    });

    it('repeats thirty times when the run names no count', () => {
        expect(
            askedOf({
                eventName: 'workflow_dispatch',
                spec: E2E_SPEC,
                repeat: '',
                commitMessage: '',
            }),
        ).toEqual({ spec: E2E_SPEC, repeat: DEFAULT_REPEAT });
        expect(DEFAULT_REPEAT).toBe('30');
    });
});

describe('what a push to a flakes branch asks for (askedOf)', () => {
    const push = (commitMessage) => ({
        eventName: 'push',
        spec: '',
        repeat: '',
        commitMessage,
    });

    it('reads the path and the count from the first line of the commit', () => {
        expect(askedOf(push(`flakes: ${E2E_SPEC} x50\n\nwhatever follows`))).toEqual({
            spec: E2E_SPEC,
            repeat: '50',
        });
    });

    it.each([
        ['an ordinary message', 'fix(async): something'],
        ['a missing count', `flakes: ${E2E_SPEC}`],
        ['a count with no x', `flakes: ${E2E_SPEC} 50`],
        ['an extra word', `flakes: ${E2E_SPEC} x50 now`],
        ['a message that only names it on a later line', `wip\nflakes: ${E2E_SPEC} x50`],
        ['an empty message', ''],
    ])('refuses %s', (_name, message) => {
        expect(() => askedOf(push(message))).toThrow(FlakesTargetError);
    });
});

describe('an event the workflow does not answer to (askedOf)', () => {
    it('names the event and refuses it', () => {
        expect(() =>
            askedOf({ eventName: 'pull_request', spec: E2E_SPEC, repeat: '5', commitMessage: '' }),
        ).toThrow('pull_request');
    });
});

describe('what the job runs (targetOf)', () => {
    it('drives an end-to-end spec of an app with Playwright, in that app', () => {
        expect(targetOf({ spec: E2E_SPEC, repeat: '50' }, present)).toEqual({
            spec: E2E_SPEC,
            repeat: '50',
            kind: 'e2e',
            app: 'async',
        });
        expect(
            targetOf({ spec: 'apps/sync/tests/e2e/send.spec.ts', repeat: '3' }, present),
        ).toMatchObject({ kind: 'e2e', app: 'sync' });
    });

    it('drives any other file with vitest, and no app', () => {
        expect(targetOf({ spec: VITEST_SPEC, repeat: '30' }, present)).toEqual({
            spec: VITEST_SPEC,
            repeat: '30',
            kind: 'vitest',
            app: '',
        });
    });

    it.each([
        ['an option', '--config=evil.ts'],
        ['a path that climbs', 'apps/async/../../etc/passwd'],
        ['a space', 'apps/async/tests/e2e/a b.spec.ts'],
        ['a shell word', 'a;rm -rf x'],
        ['a substitution', '$(whoami)'],
        ['a quote', "a'b"],
        ['an empty path', ''],
    ])('refuses a path with %s', (_name, spec) => {
        expect(() => targetOf({ spec, repeat: '5' }, present)).toThrow(FlakesTargetError);
    });

    it.each([
        ['none', ''],
        ['zero', '0'],
        ['four digits', '1000'],
        ['a sign', '-5'],
        ['a fraction', '2.5'],
        ['a word', 'many'],
    ])('refuses %s as a count', (_name, repeat) => {
        expect(() => targetOf({ spec: E2E_SPEC, repeat }, present)).toThrow(FlakesTargetError);
    });

    it('refuses a path that is no file of the branch, instead of running nothing and passing', () => {
        expect(() => targetOf({ spec: E2E_SPEC, repeat: '5' }, () => false)).toThrow(
            'is not a file',
        );
    });
});
