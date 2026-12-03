import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
    integrityOf,
    publishArgs,
    publishedIntegrity,
    publishNeeded,
    tarballOf,
} from '../../publish/npm-publish.mjs';

const made = [];

afterEach(() => {
    for (const dir of made.splice(0)) {
        rmSync(dir, { recursive: true, force: true });
    }
});

/** A registry that answers one document, or a status with nothing, and notes what it was asked. */
function registry({ status = 200, document = {} }) {
    const asked = [];

    async function answer(url) {
        asked.push(url);

        return {
            status,
            ok: status >= 200 && status < 300,
            json: async () => document,
        };
    }

    return { asked, answer };
}

describe('the bytes of a tarball', () => {
    it('are named as npm names them: the sha512 of the file, in base64', () => {
        const bytes = Buffer.from('a tarball');
        const sha = createHash('sha512').update(bytes).digest('base64');

        expect(integrityOf(bytes)).toBe(`sha512-${sha}`);
    });
});

describe('what npm holds of a version', () => {
    it('is the integrity of that version, read from the document of the package', async () => {
        const { asked, answer } = registry({
            document: { versions: { '0.1.0': { dist: { integrity: 'sha512-abc' } } } },
        });

        await expect(publishedIntegrity('@usemandor/cli', '0.1.0', answer)).resolves.toBe(
            'sha512-abc',
        );
        expect(asked).toEqual(['https://registry.npmjs.org/@usemandor%2fcli']);
    });

    it('is nothing for a version npm does not have', async () => {
        const { answer } = registry({ document: { versions: { '0.1.0': {} } } });

        await expect(publishedIntegrity('@usemandor/cli', '0.2.0', answer)).resolves.toBe('');
    });

    /** Before its first version, a package is a 404: that is no failure, only nothing yet. */
    it('is nothing for a package npm does not have yet', async () => {
        const { answer } = registry({ status: 404 });

        await expect(publishedIntegrity('@usemandor/cli', '0.1.0', answer)).resolves.toBe('');
    });

    it('fails when npm answers with anything else, rather than publishing blind', async () => {
        const { answer } = registry({ status: 503 });

        await expect(publishedIntegrity('@usemandor/cli', '0.1.0', answer)).rejects.toThrow(/503/u);
    });
});

describe('whether a release publishes', () => {
    const release = { name: '@usemandor/cli', version: '0.1.0', ours: 'sha512-ours' };

    it('does for a version npm does not have', () => {
        expect(publishNeeded({ ...release, published: '' })).toBe(true);
    });

    /**
     * The first version goes out by hand, since npm trusts a publisher only for a package that
     * exists; a run that failed once npm took it is run again. Either way the bytes are these.
     */
    it('does not for a version npm already holds with these very bytes', () => {
        expect(publishNeeded({ ...release, published: 'sha512-ours' })).toBe(false);
    });

    it('fails for a version npm holds with other bytes: npm takes a version once', () => {
        expect(() => publishNeeded({ ...release, published: 'sha512-other' })).toThrow(
            /@usemandor\/cli@0\.1\.0 is on npm with other bytes/u,
        );
    });
});

describe('the publish', () => {
    it('sends a beta to next and a stable to latest, public, running no script of the package', () => {
        expect(publishArgs('pkg/usemandor-cli-0.1.0-beta.1.tgz', 'true')).toEqual([
            'publish',
            resolve('pkg/usemandor-cli-0.1.0-beta.1.tgz'),
            '--tag',
            'next',
            '--access',
            'public',
            '--ignore-scripts',
        ]);
        expect(publishArgs('pkg/usemandor-cli-0.1.0.tgz', 'false')).toContain('latest');
    });

    it('refuses a channel it cannot read', () => {
        expect(() => publishArgs('pkg/usemandor-cli-0.1.0.tgz', 'yes')).toThrow(/true or false/u);
    });
});

describe('the tarball of a release', () => {
    it('is the one npm pack names for the package and the version of the plan', () => {
        const dir = mkdtempSync(join(tmpdir(), 'mandor-npm-publish-'));

        made.push(dir);
        writeFileSync(join(dir, 'usemandor-cli-0.1.0-beta.1.tgz'), 'bytes');

        expect(tarballOf(dir, '@usemandor/cli', '0.1.0-beta.1')).toBe(
            join(dir, 'usemandor-cli-0.1.0-beta.1.tgz'),
        );
    });

    it('fails when the draft holds no tarball of that version', () => {
        const dir = mkdtempSync(join(tmpdir(), 'mandor-npm-publish-'));

        made.push(dir);
        writeFileSync(join(dir, 'usemandor-cli-0.1.0-beta.1.tgz'), 'bytes');

        expect(() => tarballOf(dir, '@usemandor/cli', '0.1.0-beta.2')).toThrow(
            /usemandor-cli-0\.1\.0-beta\.2\.tgz/u,
        );
    });
});
