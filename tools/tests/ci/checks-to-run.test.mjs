import { describe, expect, it } from 'vitest';

import { checksToRun, outputLines } from '../../ci/changed-scope.mjs';
import { APPS, shardsOf } from '../../ci/e2e-shards.mjs';

/** Every part of both apps, the way a system lists what it runs. */
const ALL = shardsOf(APPS);

function partsOf(app) {
    return ALL.filter((part) => part.app === app);
}

describe('what a pull request runs once its earlier proof is read (checksToRun)', () => {
    const FULL = { e2e: true, macos: true };

    it('runs every check with nothing to reuse', () => {
        expect(checksToRun(FULL, new Set(), [])).toEqual({
            full: false,
            e2e: true,
            macos: true,
            'verify-windows': true,
            'e2e-linux': ALL,
            'e2e-windows': ALL,
            'e2e-macos': ALL,
        });
    });

    it('leaves out what was proven, and runs what failed', () => {
        const reused = new Set(['verify (windows-latest)', 'e2e sync (windows-latest)']);

        expect(checksToRun(FULL, reused, [])).toEqual({
            full: false,
            e2e: true,
            macos: true,
            'verify-windows': false,
            'e2e-linux': ALL,
            'e2e-windows': partsOf('async'),
            'e2e-macos': ALL,
        });
    });

    /** Both parts of an app are proven together or run together: there is no half of a proof. */
    it('leaves out an app on a system with every part of it at once', () => {
        const checks = checksToRun(FULL, new Set(['e2e async (windows-latest)']), []);

        expect(checks['e2e-windows']).toEqual(partsOf('sync'));
        expect(checks['e2e-macos']).toEqual(ALL);
    });

    /** The protected macOS check still waits for the apps: only the proven one is left out. */
    it('leaves out a macOS app once it was proven', () => {
        const checks = checksToRun(FULL, new Set(['e2e async (macos-latest)']), []);

        expect(checks.macos).toBe(true);
        expect(checks['e2e-macos']).toEqual(partsOf('sync'));
        expect(checks['e2e-windows']).toEqual(ALL);
    });

    /** A label is a request to run: it is not satisfied by an earlier run. */
    it('runs both macOS apps when the label asks for it, proven or not', () => {
        const reused = new Set(['e2e async (macos-latest)', 'e2e sync (macos-latest)']);

        expect(checksToRun(FULL, reused, ['e2e:macos'])['e2e-macos']).toEqual(ALL);
        expect(checksToRun(FULL, reused, [])['e2e-macos']).toEqual([]);
    });

    /** Linux is where a failure costs the least, so it repeats whatever the scope reaches. */
    it('runs Linux whole whatever was proven on the other systems', () => {
        const everything = new Set([
            'verify (windows-latest)',
            'e2e async (windows-latest)',
            'e2e sync (windows-latest)',
            'e2e async (macos-latest)',
            'e2e sync (macos-latest)',
        ]);
        const checks = checksToRun(FULL, everything, []);

        expect(checks['e2e-linux']).toEqual(ALL);
        expect(checks['e2e-windows']).toEqual([]);
        expect(checks['e2e-macos']).toEqual([]);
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
            'e2e-linux': [],
            'e2e-windows': [],
            'e2e-macos': [],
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
            'e2e-linux': [],
            'e2e-windows': [],
            'e2e-macos': [],
        });
    });
});

/** `GITHUB_OUTPUT` takes a name and a value on one line: a list of parts travels as its JSON. */
describe('what the job writes for the ones that wait on it (outputLines)', () => {
    it('writes a flag as true or false and a list of parts as one line of JSON', () => {
        expect(
            outputLines({
                full: false,
                'verify-windows': true,
                'e2e-linux': [{ app: 'async', shard: 1 }],
                'e2e-macos': [],
            }),
        ).toBe(
            [
                'full=false',
                'verify-windows=true',
                'e2e-linux=[{"app":"async","shard":1}]',
                'e2e-macos=[]',
                '',
            ].join('\n'),
        );
    });

    /** A job reads the line back with `fromJSON`: what it parses is what the scope listed. */
    it('writes a list the workflow reads back whole', () => {
        const checks = checksToRun({ e2e: true, macos: true }, new Set(), []);
        const line = outputLines(checks)
            .split('\n')
            .find((each) => each.startsWith('e2e-windows='));

        expect(JSON.parse(line.slice('e2e-windows='.length))).toEqual(ALL);
    });
});
