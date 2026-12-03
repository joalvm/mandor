import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { declaredByMandor, edgesOf, overrideEntries, verdictOf } from '../deps/override-edges.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

function textOf(path) {
    return readFileSync(join(ROOT, path), 'utf8');
}

const { overrides } = JSON.parse(textOf('package.json'));
const { packages } = JSON.parse(textOf('package-lock.json'));
const ENTRIES = overrideEntries(overrides).map((entry) => ({
    ...entry,
    verdict: verdictOf(entry, edgesOf(entry, packages)),
}));
const PROOFS = textOf('tools/tests/override-majors.test.mjs');

/** The keys of the table in CONTRIBUTING.md §Dependencies: one row per override. */
function documentedKeys() {
    const text = textOf('CONTRIBUTING.md');
    const section = text.slice(text.indexOf('## Dependencies'));
    const end = section.indexOf('\n## ', 1);
    const table = section.slice(0, end === -1 ? undefined : end);

    // Prettier pads each cell to its column, so the key cell ends at the first bar.
    return [...table.matchAll(/^\| `([^`]+)` *\|/gmu)].map(([, key]) => key);
}

/**
 * An override is the last resort, and a costly one: npm stops resolving the package, `ncu` and
 * Dependabot stop moving it, and nobody sees the day upstream ships the fix. So each one stays
 * only while it does its job, and this file says so the day it stops.
 */
describe('the overrides of the root manifest', () => {
    it('each have their row in CONTRIBUTING.md, and no row outlives its override', () => {
        expect(documentedKeys().toSorted()).toEqual(ENTRIES.map(({ key }) => key).toSorted());
    });

    it.each(ENTRIES)('$key still replaces a version a dependent asks for', ({ key, verdict }) => {
        expect(
            verdict.needed,
            `${key}: every dependent already accepts what it gives. Delete it and its row.`,
        ).toBe(true);
    });

    it.each(ENTRIES)('$key holds no dependent below what it asks', ({ key, value, verdict }) => {
        expect(verdict.heldBack, `${key}: ${value} is older than they ask. Raise it.`).toEqual([]);
    });

    it.each(ENTRIES)('$key gives what Mandor itself asks for the package', ({ name, value }) => {
        const own = declaredByMandor(name, packages);

        expect(value.startsWith('file:') ? [] : own.filter((spec) => spec !== value)).toEqual([]);
    });

    it.each(ENTRIES.filter(({ verdict }) => verdict.crossing.length > 0))(
        '$key crosses a major only with its proof in override-majors.test.mjs',
        ({ key }) => {
            expect(PROOFS).toContain(`describe('${key}'`);
        },
    );
});
