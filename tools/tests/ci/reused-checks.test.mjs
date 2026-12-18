import { describe, expect, it, vi } from 'vitest';

import { readReusedChecks, reusedChecks } from '../../ci/reused-checks.mjs';

const MACOS = 'e2e sync (macos-latest)';
/** What the run reports of the app: one job per part, and none under the name of the app. */
const MACOS_PARTS = ['e2e sync 1/2 (macos-latest)', 'e2e sync 2/2 (macos-latest)'];
const WINDOWS = 'verify (windows-latest)';
/** The node tests of Windows run in two parts, and the check is proven by both. */
const WINDOWS_PARTS = ['verify 1/2 (windows-latest)', 'verify 2/2 (windows-latest)'];
const E2E_FILE = 'apps/sync/tests/e2e/support/open-section.ts';

function filesByCommit(files) {
    return (sha) => files[sha] ?? null;
}

describe('the checks a fix does not have to repeat (reusedChecks)', () => {
    /** A macOS minute is billed as ten: a fix of an e2e test repeats only what was not green. */
    it('reuses what was green when only e2e tests changed since', () => {
        const runs = [{ sha: 'before', green: [...WINDOWS_PARTS] }];

        expect(reusedChecks(runs, filesByCommit({ before: [E2E_FILE] }))).toEqual(
            new Set([WINDOWS]),
        );
    });

    /** An app is proven by all of its parts: the half that passed says nothing of the other. */
    it('reuses an app only when every part of it was green in the same run', () => {
        const half = [{ sha: 'before', green: [...WINDOWS_PARTS, MACOS_PARTS[0]] }];
        const whole = [{ sha: 'before', green: [...WINDOWS_PARTS, ...MACOS_PARTS] }];
        const files = filesByCommit({ before: [E2E_FILE] });

        expect(reusedChecks(half, files)).toEqual(new Set([WINDOWS]));
        expect(reusedChecks(whole, files)).toEqual(new Set([WINDOWS, MACOS]));
    });

    /** The node tests of Windows are two parts too: one of them green proves nothing of the other. */
    it('reuses the node tests of Windows only when both parts were green', () => {
        const half = [{ sha: 'before', green: [WINDOWS_PARTS[1]] }];
        const files = filesByCommit({ before: [E2E_FILE] });

        expect(reusedChecks(half, files)).toEqual(new Set());
        expect(reusedChecks([{ sha: 'before', green: [WINDOWS] }], files)).toEqual(new Set());
    });

    /** Two runs that each passed a part prove neither: a part is read with its sibling or not at all. */
    it('does not put together the parts of an app that two runs left green', () => {
        const runs = [
            { sha: 'last', green: [MACOS_PARTS[0]] },
            { sha: 'first', green: [MACOS_PARTS[1]] },
        ];

        expect(reusedChecks(runs, filesByCommit({ last: [E2E_FILE], first: [E2E_FILE] }))).toEqual(
            new Set(),
        );
    });

    /** A job that reported under the name of the whole app is from before the split: no proof of its parts. */
    it('takes no proof from a job named for the whole app', () => {
        const runs = [{ sha: 'before', green: [MACOS] }];

        expect(reusedChecks(runs, filesByCommit({ before: [E2E_FILE] }))).toEqual(new Set());
    });

    it('repeats a check the last run did not leave green', () => {
        const runs = [{ sha: 'before', green: [] }];

        expect(reusedChecks(runs, filesByCommit({ before: [E2E_FILE] }))).toEqual(new Set());
    });

    it.each([
        'apps/sync/src/renderer/app.tsx',
        'packages/ui/src/index.ts',
        'apps/sync/tests/unit-node/main/start.test.ts',
        '.github/workflows/ci.yml',
        'package-lock.json',
    ])('repeats everything when %s changed since', (file) => {
        const runs = [{ sha: 'before', green: [...WINDOWS_PARTS, ...MACOS_PARTS] }];

        expect(reusedChecks(runs, filesByCommit({ before: [E2E_FILE, file] }))).toEqual(new Set());
    });

    /** Two fixes in a row: the check skipped on the last run was proven on the one before it. */
    it('reads each check from the newest run where it was green', () => {
        const runs = [
            { sha: 'last', green: MACOS_PARTS },
            { sha: 'first', green: [...WINDOWS_PARTS, ...MACOS_PARTS] },
        ];
        const files = filesByCommit({ last: [E2E_FILE], first: [E2E_FILE] });

        expect(reusedChecks(runs, files)).toEqual(new Set([WINDOWS, MACOS]));
    });

    /** Code that entered between the proof and now is not proven by it, however far back. */
    it('repeats a check whose proof is older than a change of code', () => {
        const runs = [
            { sha: 'last', green: MACOS_PARTS },
            { sha: 'first', green: [...WINDOWS_PARTS] },
        ];
        const files = filesByCommit({ last: [E2E_FILE], first: [E2E_FILE, 'packages/ui/a.ts'] });

        expect(reusedChecks(runs, files)).toEqual(new Set([MACOS]));
    });

    /** History rewritten: the commit of the proof cannot be compared, so there is no proof. */
    it('repeats everything when the proof cannot be compared', () => {
        const runs = [{ sha: 'gone', green: [...WINDOWS_PARTS, ...MACOS_PARTS] }];

        expect(reusedChecks(runs, filesByCommit({}))).toEqual(new Set());
    });

    it('reuses nothing that runs on Linux, where a failure costs the least', () => {
        const runs = [
            {
                sha: 'before',
                green: ['e2e (ubuntu-latest)', 'checks (ubuntu-latest)', 'verify (ubuntu-latest)'],
            },
        ];

        expect(reusedChecks(runs, filesByCommit({ before: [E2E_FILE] }))).toEqual(new Set());
    });

    it('repeats everything with no earlier run', () => {
        expect(reusedChecks([], filesByCommit({}))).toEqual(new Set());
    });
});

describe('what a run reads of the earlier ones (readReusedChecks)', () => {
    const commit = { branch: 'feat/x', head: 'abc', runId: '7' };

    /** The queue tests a tree no earlier run saw, so there is nothing to reuse and nothing to read. */
    it('reads no earlier run and reuses nothing for a queue entry', () => {
        const read = vi.fn();

        expect(readReusedChecks({ ...commit, event: 'merge_group' }, read)).toEqual(new Set());
        expect(read).not.toHaveBeenCalled();
    });

    it('runs everything when the earlier runs of a pull request cannot be read', () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        const read = vi.fn(() => {
            throw new Error('no token');
        });

        expect(readReusedChecks({ ...commit, event: 'pull_request' }, read)).toEqual(new Set());
        expect(read).toHaveBeenCalledWith('feat/x', '7');
        expect(log).toHaveBeenCalledWith(expect.stringContaining('everything runs'));
        log.mockRestore();
    });
});
