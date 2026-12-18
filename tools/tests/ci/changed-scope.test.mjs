import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { checksToRun, cliScope, runRange, scopeOf } from '../../ci/changed-scope.mjs';
import { appPaths } from '../../publish/app-paths.mjs';

const ROOT = join(import.meta.dirname, '..', '..', '..');

describe('what a pull request runs once its earlier proof is read (checksToRun)', () => {
    const FULL = { e2e: true, macos: true };

    it('runs every check with nothing to reuse', () => {
        expect(checksToRun(FULL, new Set(), [])).toEqual({
            full: false,
            e2e: true,
            macos: true,
            'verify-windows': true,
            'e2e-windows-async': true,
            'e2e-windows-sync': true,
            'e2e-macos-async': true,
            'e2e-macos-sync': true,
        });
    });

    it('leaves out what was proven, and runs what failed', () => {
        const reused = new Set(['verify (windows-latest)', 'e2e sync (windows-latest)']);

        expect(checksToRun(FULL, reused, [])).toEqual({
            full: false,
            e2e: true,
            macos: true,
            'verify-windows': false,
            'e2e-windows-async': true,
            'e2e-windows-sync': false,
            'e2e-macos-async': true,
            'e2e-macos-sync': true,
        });
    });

    /** The protected macOS check still waits for the apps: only the proven one is left out. */
    it('leaves out a macOS app once it was proven', () => {
        const checks = checksToRun(FULL, new Set(['e2e async (macos-latest)']), []);

        expect(checks.macos).toBe(true);
        expect(checks['e2e-macos-async']).toBe(false);
        expect(checks['e2e-macos-sync']).toBe(true);
    });

    /** A label is a request to run: it is not satisfied by an earlier run. */
    it('runs both macOS apps when the label asks for it, proven or not', () => {
        const reused = new Set(['e2e async (macos-latest)', 'e2e sync (macos-latest)']);
        const checks = checksToRun(FULL, reused, ['e2e:macos']);

        expect(checks['e2e-macos-async']).toBe(true);
        expect(checks['e2e-macos-sync']).toBe(true);
    });

    /**
     * The label asks a pull request for what the queue will run. It adds no check of its own: the
     * windows still open only where the files reach them, and the label of macOS keeps its meaning.
     */
    it('tells the workflow a pull request asked for what the queue runs, and only by the label', () => {
        const scope = { e2e: false, macos: false };

        expect(checksToRun(scope, new Set(), ['ci:full'])).toMatchObject({
            full: true,
            e2e: false,
            macos: false,
            'e2e-windows-async': false,
            'e2e-macos-sync': false,
        });
        expect(checksToRun(scope, new Set(), ['e2e:macos']).full).toBe(false);
        expect(checksToRun(scope, new Set(), ['ci:fullest', 'full']).full).toBe(false);
    });

    it('opens no window a change of prose does not reach, with nothing reused', () => {
        expect(checksToRun({ e2e: false, macos: false }, new Set(), [])).toEqual({
            full: false,
            e2e: false,
            macos: false,
            'verify-windows': true,
            'e2e-windows-async': false,
            'e2e-windows-sync': false,
            'e2e-macos-async': false,
            'e2e-macos-sync': false,
        });
    });
});

describe('what a pull request has to run (scopeOf)', () => {
    /** The public site is built and checked by its own tests; no window of the apps draws it. */
    it('opens no window for a change that only touches the public site', () => {
        expect(
            scopeOf(
                [
                    'site/pages/en/index.html',
                    'site/styles.css',
                    'tools/site/build-site.mjs',
                    'tools/tests/site/build-site.test.mjs',
                    '.github/workflows/pages.yml',
                ],
                [],
            ),
        ).toEqual({ e2e: false, macos: false });
    });

    /** The command line runs in a terminal: its own job proves it, on the node it accepts. */
    it('opens no window for a change that only touches the command line', () => {
        expect(
            scopeOf(
                [
                    'apps/cli/package.json',
                    'apps/cli/src/run/run-command.ts',
                    'apps/cli/tests/unit-node/manifest.test.ts',
                    'tools/cli/smoke-cli.mjs',
                ],
                [],
            ),
        ).toEqual({ e2e: false, macos: false });
    });

    it('still opens the windows the rest of the change reaches', () => {
        expect(scopeOf(['site/styles.css', 'apps/sync/src/main/index.ts'], [])).toEqual({
            e2e: true,
            macos: true,
        });
    });

    /** Prose reaches no window: the end-to-end runs would open the same app twice for nothing. */
    it('opens no window for a change that only touches prose', () => {
        expect(
            scopeOf(['docs/plans/hito-5/README.md', 'skills/testing/SKILL.md', 'AGENTS.md'], []),
        ).toEqual({ e2e: false, macos: false });
    });

    it('opens the windows of Linux and Windows for any change of code', () => {
        expect(scopeOf(['packages/collections/src/collection-store.ts'], [])).toEqual({
            e2e: true,
            macos: false,
        });
    });

    /**
     * A macOS minute is billed as ten. The window there only behaves differently where the app
     * meets the system: the main process, the preload, the host, the chrome of the window, how it
     * is packaged and the Electron it ships with.
     */
    it.each([
        'apps/async/src/main/start-async.ts',
        'apps/sync/src/preload/index.ts',
        'packages/host/src/window/create-window.ts',
        'packages/shell/src/components/title-bar/WindowControls.tsx',
        'apps/sync/electron-builder.yml',
        'apps/async/electron.vite.config.ts',
        'apps/async/resources/icon.icns',
        'apps/sync/package.json',
        'package-lock.json',
        'apps/async/tests/e2e/hito-4.spec.ts',
        'apps/sync/playwright.config.ts',
        '.github/workflows/ci.yml',
        '.github/actions/unscanned-workspace/action.yml',
    ])('opens the window of macOS when %s changes', (file) => {
        expect(scopeOf(['docs/notes.md', file], [])).toEqual({ e2e: true, macos: true });
    });

    it('opens the window of macOS when the pull request asks for it by label', () => {
        expect(scopeOf(['packages/vars/src/resolve.ts'], ['e2e:macos'])).toEqual({
            e2e: true,
            macos: true,
        });
    });

    /** A label is a request to run, not a reason to run less: prose with the label still opens. */
    it('opens every window for a labelled change, even of prose', () => {
        expect(scopeOf(['docs/notes.md'], ['e2e:macos'])).toEqual({ e2e: true, macos: true });
    });

    /** No list of files is no evidence: an empty diff runs everything rather than nothing. */
    it('runs everything when it cannot tell what changed', () => {
        expect(scopeOf([], [])).toEqual({ e2e: true, macos: true });
    });
});

describe('whether a pull request runs the command line on its oldest node (cliScope)', () => {
    const PATHS = ['apps/cli', 'packages/runner', 'packages/schema'];

    it.each([
        'apps/cli/src/mandor.ts',
        'packages/runner/src/run-collection.ts',
        'packages/schema/tests/item.test.ts',
        'tools/cli/smoke-cli.mjs',
        'tools/notices/write-notices.mjs',
        'package-lock.json',
        '.github/workflows/ci.yml',
        'vitest.config.ts',
        'tools/vitest/main.ts',
    ])('runs when %s changes', (file) => {
        expect(cliScope(['docs/notes.md', file], PATHS)).toBe(true);
    });

    /** A folder is matched whole: `packages/schema-x` is another package than `packages/schema`. */
    it('runs for nothing the command line neither ships nor runs on', () => {
        expect(
            cliScope(
                [
                    'docs/notes.md',
                    'apps/sync/src/renderer/app/App.tsx',
                    'packages/collections/src/collection-store.ts',
                    'packages/schema-x/src/index.ts',
                    '.github/workflows/release.yml',
                ],
                PATHS,
            ),
        ).toBe(false);
    });

    it('runs when it cannot tell what changed', () => {
        expect(cliScope([], PATHS)).toBe(true);
    });

    /** The real manifests: the CLI bundles the core it runs on, and no package that draws. */
    it('reaches the packages the CLI bundles, read from the manifests', () => {
        const paths = appPaths(ROOT, 'cli');

        expect(cliScope(['packages/store-fs/src/index.ts'], paths)).toBe(true);
        expect(cliScope(['packages/transport-sync/src/index.ts'], paths)).toBe(true);
        expect(cliScope(['packages/ui/src/index.ts'], paths)).toBe(false);
        expect(cliScope(['packages/host/src/index.ts'], paths)).toBe(false);
    });
});

describe('the range a run reads (runRange)', () => {
    it('reads a pull request as checked out, against its base, with the labels it carries', () => {
        expect(
            runRange({
                CI_EVENT: 'pull_request',
                QA_BASE: 'origin/main',
                QA_LABELS: '["e2e:macos"]',
            }),
        ).toEqual({ base: 'origin/main', head: 'HEAD', labels: ['e2e:macos'] });
    });

    it('defaults to origin/main and no labels when the environment says nothing', () => {
        expect(runRange({})).toEqual({ base: 'origin/main', head: 'HEAD', labels: [] });
    });

    /** A queue entry has no pull request: the labels of the environment are not its own. */
    it('reads a queue entry between the base and the head the queue built, with no labels', () => {
        expect(
            runRange({
                CI_EVENT: 'merge_group',
                QA_BASE: 'aaaa111',
                HEAD_SHA: 'bbbb222',
                QA_LABELS: '["e2e:macos"]',
            }),
        ).toEqual({ base: 'aaaa111', head: 'bbbb222', labels: [] });
    });

    /** The queue never asks by label: the workflow runs the other systems there by the event. */
    it('counts no label of a queue entry, `ci:full` included', () => {
        const { labels } = runRange({
            CI_EVENT: 'merge_group',
            QA_BASE: 'a',
            HEAD_SHA: 'b',
            QA_LABELS: '["ci:full"]',
        });

        expect(checksToRun({ e2e: true, macos: true }, new Set(), labels).full).toBe(false);
    });

    it.each([{ HEAD_SHA: 'bbbb222' }, { QA_BASE: 'aaaa111' }, {}])(
        'refuses a queue entry that does not name its whole range (%j)',
        (range) => {
            expect(() => runRange({ CI_EVENT: 'merge_group', ...range })).toThrow(
                'QA_BASE and HEAD_SHA',
            );
        },
    );

    /** With no label to ask for it and nothing earlier to reuse, the queue runs what the files reach. */
    it('opens in the queue only the windows the files reach', () => {
        const { labels } = runRange({ CI_EVENT: 'merge_group', QA_BASE: 'a', HEAD_SHA: 'b' });
        const checks = checksToRun(
            scopeOf(['packages/host/src/index.ts'], labels),
            new Set(),
            labels,
        );

        expect(checks['e2e-macos-async']).toBe(true);
        expect(
            checksToRun(scopeOf(['packages/ui/src/a.tsx'], labels), new Set(), labels)[
                'e2e-macos-sync'
            ],
        ).toBe(false);
    });
});
