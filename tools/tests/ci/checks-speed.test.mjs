import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const ROOT = join(import.meta.dirname, '..', '..', '..');

function read(path) {
    return readFile(join(ROOT, path), 'utf8');
}

const workflow = parse(await read('.github/workflows/ci.yml'));
const { scripts } = JSON.parse(await read('package.json'));

/** What changes the answer of Prettier besides the files: its version and its settings. */
const CONFIG = "hashFiles('package-lock.json', '.prettierrc*', '.prettierignore')";

describe('what keeps the checks of the pull request short', () => {
    /** Prettier rereads about five thousand files in every run unless it remembers what it found. */
    it('has Prettier skip a file whose content it already found formatted', () => {
        expect(scripts['format:check']).toBe('prettier --check --cache --cache-strategy content .');
        expect(scripts.format).toBe('prettier --write --cache --cache-strategy content .');
    });

    /**
     * The cache is keyed by the content of each file, so one from an older run is short, never
     * wrong. The commit in the key makes every run save what it learned, and the restore key starts
     * the next one from the latest cache saved under the same Prettier and the same settings.
     */
    it('keeps the cache of Prettier between runs, restored before the checks run', () => {
        const { steps } = workflow.jobs['checks-linux'];
        const install = steps.findIndex((step) => step.run === 'npm ci --ignore-scripts');
        const cache = steps.findIndex((step) => step.uses?.startsWith('actions/cache@'));
        const checks = steps.findIndex((step) => step.run === 'npm run verify:checks');

        expect(install).toBeLessThan(cache);
        expect(cache).toBeLessThan(checks);
        expect(steps[cache].with).toEqual({
            path: 'node_modules/.cache/prettier',
            key: `prettier-\${{ ${CONFIG} }}-\${{ github.sha }}`,
            'restore-keys': `prettier-\${{ ${CONFIG} }}-`,
        });
    });

    /** A cache of a rule that reads types answers from the files it saw, not from the ones it imports. */
    it('leaves ESLint without a cache: a typed rule would pass on an answer that went stale', async () => {
        expect(scripts.lint).not.toContain('--cache');
        expect(await read('tools/lint.mjs')).not.toContain('--cache');
    });
});
