import { describe, expect, it } from 'vitest';

import manifest from '../../package.json' with { type: 'json' };

describe('the manifest of the CLI', () => {
    /**
     * The build holds every package of the repo and every library it uses: an install from npm
     * downloads nothing more, and a `@mandor/*` package listed here would be required as TypeScript.
     */
    it('depends on nothing at run time', () => {
        expect(manifest).not.toHaveProperty('dependencies');
    });

    it('runs the built program by the name mandor, and ships only the build', () => {
        expect(manifest.bin).toEqual({ mandor: './dist/mandor.mjs' });
        expect(manifest.files).toEqual(['dist']);
    });

    /**
     * npm attaches provenance only when the repository of the manifest is the one the workflow
     * ran in, and a scoped package goes out private unless told otherwise.
     */
    it('is published: public, from the repository and the folder it is built in', () => {
        expect(manifest).not.toHaveProperty('private');
        expect(manifest.publishConfig).toEqual({ access: 'public' });
        expect(manifest.repository).toEqual({
            type: 'git',
            url: 'git+https://github.com/usemandor/mandor.git',
            directory: 'apps/cli',
        });
        expect(manifest.license).toBe('AGPL-3.0-only');
    });

    /** The oldest node the build targets: `node22` in its vite config, with `styleText` per stream. */
    it('accepts node 22 from the release that colors per stream', () => {
        expect(manifest.engines.node).toBe('>=22.19.0');
    });
});
