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

/** A version with no prerelease of its own: what npm holds of a stable. */
const STABLE = /^\d+\.\d+\.\d+$/u;

/** Where each channel goes on npm, by whether the package has a stable there. */
const DIST_TAGS = {
    true: (hasStable) => (hasStable ? 'next' : 'latest'),
    false: () => 'latest',
};

/** The integrity npm records for a tarball: the sha512 of its bytes, in base64. */
export function integrityOf(bytes) {
    return `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
}

/**
 * What npm holds of a package, with no version for one it does not have. Read without npm: the
 * client would send the token the publish is about to ask for.
 *
 * @param {string} name the package, scope included
 * @param {typeof fetch} fetchOf how the registry is asked; the runtime's own in a release
 */
export async function publishedPackage(name, fetchOf) {
    const response = await fetchOf(`${REGISTRY}/${name.replace('/', '%2f')}`, {
        headers: { accept: 'application/json' },
    });

    if (response.status === 404) {
        return { versions: {} };
    }

    if (!response.ok) {
        throw new Error(`npm answered ${String(response.status)} for ${name}: nothing published.`);
    }

    return response.json();
}

/** The integrity npm holds for a version, or nothing for a version it does not have. */
export function integrityIn(held, version) {
    return held.versions?.[version]?.dist?.integrity ?? '';
}

/**
 * The tag of npm a release goes to: a stable to `latest` and a beta to `next`. While npm holds no
 * stable a beta goes to `latest` too: `npx @usemandor/cli` takes that one, and it would stay on
 * the first beta for good.
 */
export function distTagOf(prerelease, held) {
    const tagOf = DIST_TAGS[prerelease];

    if (tagOf === undefined) {
        throw new Error(`"${prerelease}" says no channel: a prerelease is true or false.`);
    }

    return tagOf(Object.keys(held.versions ?? {}).some((version) => STABLE.test(version)));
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

/** The publish of a tarball as it is, under a tag of npm, running none of its scripts. */
export function publishArgs(tarball, tag) {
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
    const ours = integrityOf(readFileSync(tarball));
    const held = await publishedPackage(name, fetch);
    const args = publishArgs(tarball, distTagOf(prerelease, held));
    const published = integrityIn(held, version);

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
