import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

async function textOf(path) {
    return readFile(join(ROOT, path), 'utf8');
}

/**
 * Every tar below 8 carries advisories, and electron-builder and node-gyp still ask for 7, so the
 * root `overrides` hands them 8. electron-builder only creates and extracts files, which 8 keeps.
 * node-gyp pipes a download into `extract()`, a stream 8 no longer is: it runs only when the apps
 * rebuild native modules, and they have none. Turning the rebuild on needs that settled first.
 */
describe('the tar every package gets', () => {
    it('is 8 or later', async () => {
        const { overrides } = JSON.parse(await textOf('package.json'));

        expect(Number(String(overrides.tar).split('.')[0])).toBeGreaterThanOrEqual(8);
    });

    it.each(['apps/async/electron-builder.yml', 'apps/sync/electron-builder.yml'])(
        'never reaches node-gyp, since %s rebuilds no native module',
        async (path) => {
            expect(parse(await textOf(path)).npmRebuild).toBe(false);
        },
    );
});
