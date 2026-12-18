import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** What never reaches GitHub, and the links `skills:link` makes back to `skills/`. */
const SKIPPED = new Set([
    'node_modules',
    '.git',
    'dist',
    'build',
    'out',
    'coverage',
    '.turbo',
    '.local-ci',
    '.claude',
    '.agents',
]);

/** Every SKILL.md of the repo, wherever it is: the skills CLI searches deep when it finds none. */
async function skillFiles(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    const folders = entries.filter((entry) => entry.isDirectory() && !SKIPPED.has(entry.name));
    const nested = await Promise.all(folders.map((entry) => skillFiles(join(dir, entry.name))));
    const here = entries.some((entry) => entry.isFile() && entry.name === 'SKILL.md');

    return [...(here ? [join(dir, 'SKILL.md')] : []), ...nested.flat()];
}

/** A skill as `npx skills add` reads it: its name, and whether it hides from discovery. */
async function skillOf(path) {
    const text = await readFile(path, 'utf8');
    const front = /^---\n(?<front>[\s\S]*?)\n---\n/u.exec(text)?.groups?.front ?? '';

    return {
        path: relative(ROOT, path).split(sep).join('/'),
        name: /^name: (?<name>.+)$/mu.exec(front)?.groups?.name ?? '',
        internal: /^metadata:\n\s+internal: true$/mu.test(front),
    };
}

async function skills() {
    return Promise.all((await skillFiles(ROOT)).map((path) => skillOf(path)));
}

/**
 * `npx skills add usemandor/mandor` offers every skill it finds in the repo and skills.sh lists what
 * people install from it. The standards in `skills/` are for working on Mandor, so they hide with
 * `metadata.internal`, and the one skill for the agents of whoever uses Mandor is all it offers.
 */
describe('the skills npx skills add finds in this repo', () => {
    it('are only the mandor skill', async () => {
        const visible = (await skills()).filter(({ internal }) => !internal);

        expect(visible.map(({ name }) => name)).toEqual(['mandor']);
    });

    it('come from the folder skills.sh.json points at', async () => {
        const { paths } = JSON.parse(await readFile(join(ROOT, 'skills.sh.json'), 'utf8'));
        const visible = (await skills()).filter(({ internal }) => !internal);
        const outside = visible.filter(({ path }) =>
            paths.every((each) => !path.startsWith(`${each.replace(/^\.\//u, '')}/`)),
        );

        expect(visible.length).toBeGreaterThan(0);
        expect(outside).toEqual([]);
    });

    it('leave out every standard in skills/', async () => {
        const standards = (await skills()).filter(({ path }) => path.startsWith('skills/'));

        expect(standards.length).toBeGreaterThan(0);
        expect(standards.filter(({ internal }) => !internal)).toEqual([]);
    });
});
