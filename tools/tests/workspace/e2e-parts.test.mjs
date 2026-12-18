import { readdirSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { DEFAULT_SECONDS, partNamed, partsOf, SECONDS } from '../../workspace/e2e-parts.mjs';

const APPS = ['async', 'sync'];

/** The spec files of an app, as the config of Playwright lists them. */
function specsOf(app) {
    return readdirSync(new URL(`../../../apps/${app}/tests/e2e/`, import.meta.url)).filter((name) =>
        name.endsWith('.spec.ts'),
    );
}

function secondsOf(app, files) {
    return files.reduce((sum, file) => sum + (SECONDS[app][file] ?? DEFAULT_SECONDS), 0);
}

describe('the spec files an app runs, dealt between its machines', () => {
    it('gives the heaviest files each to the machine that has the least so far', () => {
        const files = ['a.spec.ts', 'b.spec.ts', 'c.spec.ts', 'd.spec.ts', 'e.spec.ts'];
        const seconds = { 'a.spec.ts': 100, 'b.spec.ts': 60, 'c.spec.ts': 50, 'd.spec.ts': 30 };

        expect(partsOf(files, seconds, 2)).toEqual([
            ['a.spec.ts', 'd.spec.ts'],
            ['b.spec.ts', 'c.spec.ts', 'e.spec.ts'],
        ]);
    });

    it('deals the same way whatever order the files are listed in', () => {
        const files = ['x.spec.ts', 'y.spec.ts', 'z.spec.ts', 'w.spec.ts'];

        expect(partsOf([...files].reverse(), { 'z.spec.ts': 40 }, 2)).toEqual(
            partsOf(files, { 'z.spec.ts': 40 }, 2),
        );
    });

    it('keeps a file nobody timed at the seconds of an ordinary one', () => {
        expect(partsOf(['a.spec.ts', 'b.spec.ts', 'c.spec.ts'], {}, 3)).toEqual([
            ['a.spec.ts'],
            ['b.spec.ts'],
            ['c.spec.ts'],
        ]);
    });

    it('is one part with every file when there is one machine, and empty ones when files run out', () => {
        expect(partsOf(['a.spec.ts', 'b.spec.ts'], {}, 1)).toEqual([['a.spec.ts', 'b.spec.ts']]);
        expect(partsOf(['a.spec.ts'], {}, 2)).toEqual([['a.spec.ts'], []]);
    });

    it.each([0, -1, 1.5, Number.NaN])('refuses to deal between %s machines', (total) => {
        expect(() => partsOf(['a.spec.ts'], {}, total)).toThrow(RangeError);
    });

    it('reads the part a machine runs', () => {
        expect(partNamed('2/3')).toEqual({ current: 2, total: 3 });
        expect(partNamed('1/1')).toEqual({ current: 1, total: 1 });
    });

    it.each(['', '1', '0/2', '3/2', '1/2/3', 'a/b', '1.5/2'])('refuses %j as a part', (part) => {
        expect(() => partNamed(part)).toThrow(RangeError);
    });

    describe.each(APPS)('the specs of %s', (app) => {
        it('go to exactly one of the two machines, none left out and none twice', () => {
            const files = specsOf(app);
            const dealt = partsOf(files, SECONDS[app], 2).flat();

            expect(files.length).toBeGreaterThan(0);
            expect(dealt.sort()).toEqual(files.sort());
        });

        it('are timed in the table only for files that exist', () => {
            expect(specsOf(app)).toEqual(expect.arrayContaining(Object.keys(SECONDS[app])));
        });

        it('leave the two machines within a tenth of each other', () => {
            const files = specsOf(app);
            const [first, second] = partsOf(files, SECONDS[app], 2).map((part) =>
                secondsOf(app, part),
            );

            expect(Math.abs(first - second)).toBeLessThanOrEqual(secondsOf(app, files) / 10);
        });
    });
});
