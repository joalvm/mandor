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

    /** The oldest node the build targets: `node22` in its vite config, with `styleText` per stream. */
    it('accepts node 22 from the release that colors per stream', () => {
        expect(manifest.engines.node).toBe('>=22.19.0');
    });
});
