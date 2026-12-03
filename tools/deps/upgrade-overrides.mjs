import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import semver from 'semver';

import { overrideEntries } from './override-edges.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DAY_MS = 86_400_000;

/**
 * Where an override can go: `inLine`, the newest stable release its own line accepts (`^` of
 * what it gives) once it has waited the cooldown, never below what it gives; and `newest`, the
 * newest stable release of any line, which only a person moves to, with its proof.
 */
export function newestReleases({ current, times, now, cooldownDays }) {
    const ripe = Object.entries(times)
        .filter(
            ([version]) => semver.valid(version) !== null && semver.prerelease(version) === null,
        )
        .filter(([, time]) => now - Date.parse(time) >= cooldownDays * DAY_MS)
        .map(([version]) => version)
        .sort(semver.rcompare);
    const inLine = ripe.find((version) => semver.satisfies(version, `^${current}`));

    return {
        inLine: inLine === undefined || semver.lt(inLine, current) ? current : inLine,
        newest: ripe[0] === undefined || semver.lt(ripe[0], current) ? current : ripe[0],
    };
}

/** The publication time of every release of a package, as the registry npm uses lists it. */
async function releaseTimes(name) {
    const registry = process.env['npm_config_registry'] ?? 'https://registry.npmjs.org/';
    const response = await fetch(new URL(name.replace('/', '%2F'), registry));

    if (!response.ok) {
        throw new Error(`The registry answered ${String(response.status)} for ${name}.`);
    }

    return (await response.json()).time;
}

function setOverride(overrides, path, version) {
    const holder = path.slice(0, -1).reduce((node, key) => node[key], overrides);

    holder[path.at(-1)] = version;
}

/** Each override with a version moved along its line, and the majors waiting for a person. */
async function plan(entries, cooldownDays) {
    const times = new Map();
    const moved = [];
    const majors = [];

    for (const entry of entries) {
        times.set(entry.name, times.get(entry.name) ?? (await releaseTimes(entry.name)));

        const { inLine, newest } = newestReleases({
            current: entry.value,
            times: times.get(entry.name),
            now: Date.now(),
            cooldownDays,
        });

        if (inLine !== entry.value) {
            moved.push({ entry, version: inLine });
        }

        if (!semver.satisfies(newest, `^${inLine}`)) {
            majors.push(`${entry.key}: ${inLine} -> ${newest}`);
        }
    }

    return { moved, majors };
}

/** npm through the shell, where Windows finds it. The arguments are names from our manifest. */
function npm(args) {
    const result = spawnSync(['npm', ...args].join(' '), {
        cwd: ROOT,
        stdio: 'inherit',
        shell: true,
    });

    if (result.status !== 0) {
        throw new Error(`npm ${args.join(' ')} failed.`);
    }
}

/**
 * `ncu` never reads `overrides`, so this moves them: each to the newest release of its line that
 * waited as long as `.ncurc.cjs` asks. npm keeps an overridden package where the lockfile has it,
 * so the moved ones are updated by name. A new major is only reported.
 */
async function main() {
    const path = join(ROOT, 'package.json');
    const manifest = JSON.parse(readFileSync(path, 'utf8'));
    const { cooldown } = createRequire(import.meta.url)('../../.ncurc.cjs');
    const entries = overrideEntries(manifest.overrides).filter(({ value }) => semver.valid(value));
    const { moved, majors } = await plan(entries, cooldown);

    for (const { entry, version } of moved) {
        setOverride(manifest.overrides, entry.path, version);
        console.log(`${entry.key}: ${entry.value} -> ${version}`);
    }

    if (moved.length > 0) {
        writeFileSync(path, `${JSON.stringify(manifest, null, 4)}\n`, 'utf8');
        npm(['update', ...new Set(moved.map(({ entry }) => entry.name)), '--foreground-scripts']);
    }

    for (const major of majors) {
        console.warn(`New major for ${major}: adopt it with its proof, or say why it waits.`);
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    await main();
}
