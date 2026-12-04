import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Publishes the tarball of a release to npm, the one its draft holds: the smoke installed it and
 * the attestation names it. npm takes a version once, so a version it already holds with these
 * very bytes is not sent again: the first one goes out by hand, since npm trusts a publisher only
 * for a package that exists, and a run that failed after npm took it is run again.
 *
 * Usage: `node tools/publish/npm-publish.mjs <dir> <package> <version> <prerelease>`, where
 * `<dir>` holds the tarball and `<prerelease>` is `true` for a beta.
 */

const REGISTRY = 'https://registry.npmjs.org';

/** Where each channel goes on npm: `npx @usemandor/cli` takes the stable, `@next` the beta. */
const DIST_TAGS = { true: 'next', false: 'latest' };

/** The integrity npm records for a tarball: the sha512 of its bytes, in base64. */
export function integrityOf(bytes) {
    return `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
}

/**
 * The integrity npm holds for a version, or nothing for a version or a package it does not have.
 * Read without npm: the client would send the token the publish is about to ask for.
 *
 * @param {string} name the package, scope included
 * @param {string} version
 * @param {typeof fetch} fetchOf how the registry is asked; the runtime's own in a release
 */
export async function publishedIntegrity(name, version, fetchOf) {
    const response = await fetchOf(`${REGISTRY}/${name.replace('/', '%2f')}`, {
        headers: { accept: 'application/json' },
    });

    if (response.status === 404) {
        return '';
    }

    if (!response.ok) {
        throw new Error(`npm answered ${String(response.status)} for ${name}: nothing published.`);
    }

    const document = await response.json();

    return document.versions?.[version]?.dist?.integrity ?? '';
}

/** Whether the release publishes: a version npm holds must be these bytes, or it is refused. */
export function publishNeeded({ name, version, published, ours }) {
    if (published === '') {
        return true;
    }

    if (published !== ours) {
        throw new Error(
            `${name}@${version} is on npm with other bytes than the draft holds: npm takes a version once. Cut a new release.`,
        );
    }

    return false;
}

/** The publish of a tarball as it is, under the tag of its channel, running none of its scripts. */
export function publishArgs(tarball, prerelease) {
    const tag = DIST_TAGS[prerelease];

    if (tag === undefined) {
        throw new Error(`"${prerelease}" says no channel: a prerelease is true or false.`);
    }

    return ['publish', resolve(tarball), '--tag', tag, '--access', 'public', '--ignore-scripts'];
}

/** The tarball `npm pack` writes for a package and a version: `@usemandor/cli` 1.0.0 is `usemandor-cli-1.0.0.tgz`. */
export function tarballOf(dir, name, version) {
    const path = join(dir, `${name.replace(/^@/u, '').replace('/', '-')}-${version}.tgz`);

    if (!existsSync(path)) {
        throw new Error(`${path} is not there: the draft holds no tarball of ${version}.`);
    }

    return path;
}

async function main([dir = '', name = '', version = '', prerelease = '']) {
    const tarball = tarballOf(dir, name, version);
    const args = publishArgs(tarball, prerelease);
    const ours = integrityOf(readFileSync(tarball));
    const published = await publishedIntegrity(name, version, fetch);

    if (!publishNeeded({ name, version, published, ours })) {
        console.log(`${name}@${version} is on npm already, with these bytes: nothing to publish.`);

        return;
    }

    const done = spawnSync('npm', args, { stdio: 'inherit' });

    if (done.status !== 0) {
        throw new Error(`npm publish of ${name}@${version} exited with ${String(done.status)}.`);
    }
}

// A refusal is a line the run shows on its summary, not a stack of the script that wrote it.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    try {
        await main(process.argv.slice(2));
    } catch (error) {
        process.stderr.write(
            `::error::${error instanceof Error ? error.message : String(error)}\n`,
        );
        process.exitCode = 1;
    }
}
