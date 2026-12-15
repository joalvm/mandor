import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    BUNDLE_FORMAT,
    PUBLISHED_CONTRACT_REVISIONS,
} from '../../../packages/schema/src/bundle/bundle-format.ts';
import { buildSite, SITE_URL } from '../../site/build-site.mjs';

import { CODES } from './support/built-site.mjs';

const LATEST = PUBLISHED_CONTRACT_REVISIONS.at(-1);
const REVISION_URL = `${SITE_URL}schemas/workspace/${LATEST}/`;

/** The page of a language: the first one is at the root of the site, the others in their folder. */
function pageOf(code, name) {
    return code === CODES[0] ? name : `${code.toLowerCase()}/${name}`;
}

describe('the page of the workspace file format', () => {
    let outDir = '';

    beforeAll(async () => {
        outDir = await mkdtemp(join(tmpdir(), 'mandor-site-'));
        await buildSite({ outDir, releases: [] });
    });

    afterAll(async () => {
        await rm(outDir, { recursive: true, force: true });
    });

    async function read(code, name) {
        return readFile(join(outDir, pageOf(code, name)), 'utf8');
    }

    it.each(CODES)('exists in %s and is linked from the docs of that language', async (code) => {
        const docs = await read(code, 'docs.html');
        const page = await read(code, 'open-format.html');

        expect(docs).toContain('href="open-format.html"');
        expect(page).toContain('<h1>');
    });

    /** Who looks for the format starts at the home or ends at the foot of whatever page they read. */
    it.each(CODES)(
        'is linked from the home and from the foot of every page in %s',
        async (code) => {
            const home = await read(code, 'index.html');
            const [body, foot] = home.split('<footer');
            const privacy = await read(code, 'privacy.html');

            expect(body).toContain('href="open-format.html"');
            expect(foot).toContain('href="open-format.html"');
            expect(privacy.split('<footer')[1]).toContain('href="open-format.html"');
        },
    );

    it.each(CODES)(
        'names, in %s, the schema of the newest published revision and the files beside it',
        async (code) => {
            const page = await read(code, 'open-format.html');

            expect(page).toContain(`href="${REVISION_URL}workspace.schema.json"`);
            expect(page).toContain(`href="${REVISION_URL}examples/request.mandor.yaml"`);
            expect(page).toContain(`href="${REVISION_URL}examples/realtime.mandor.yaml"`);
            expect(page).toContain(`href="${REVISION_URL}conformance/cases.json"`);
            expect(page).toContain(
                `# yaml-language-server: $schema=${REVISION_URL}workspace.schema.json`,
            );
        },
    );

    it.each(CODES)(
        'says, in %s, which dialect of regular expression the patterns of the schema are',
        async (code) => {
            const page = await read(code, 'open-format.html');

            expect(page).toContain('ECMA-262');
            expect(page).toContain('<code>u</code>');
            expect(page).toContain('<code>\\p{Ll}</code>');
        },
    );

    it.each(CODES)('shows, in %s, a file of the format the apps write', async (code) => {
        const page = await read(code, 'open-format.html');

        expect(page).toContain(`formatVersion: ${BUNDLE_FORMAT}`);
    });

    it.each(CODES)('says, in %s, which license the contract is published under', async (code) => {
        const page = await read(code, 'open-format.html');
        const licenses = await read(code, 'licenses.html');

        expect(page).toContain('Apache License 2.0');
        expect(page).toContain('AGPL-3.0-only');
        expect(licenses).toContain('href="open-format.html"');
    });

    it.each(CODES)('does not call the format a standard in %s', async (code) => {
        const page = await read(code, 'open-format.html');

        expect(page).not.toMatch(/\bstandard\b|\bestándar\b/iu);
    });
});
