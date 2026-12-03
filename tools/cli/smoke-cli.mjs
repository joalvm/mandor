#!/usr/bin/env node
/**
 * The built command line, run as a CI job runs it: on whatever node runs this script, against the
 * example repo in `smoke-repo/` and a server on this machine. It proves what the tests of the
 * sources cannot: that the build starts on that node, loads its worker and the engine of the
 * scripts, reads a repo from disk, and exits with the code and the report a job reads; and that
 * the license of Mandor and the notices of what it bundles travel with it.
 *
 * Usage: `node tools/cli/smoke-cli.mjs <entry> [version]`, where `<entry>` is the `mandor.mjs` of
 * a build or of an installed package, and `[version]` the one it must say it is, when known.
 */

import { spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const REPO = join(import.meta.dirname, 'smoke-repo');

/** A request under this prefix is answered 404: the example's own test then fails. */
const BROKEN = '/broken';

/** What the run reads from the process is only what this script hands it. */
function cleanEnv() {
    return Object.fromEntries(
        Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith('MANDOR_')),
    );
}

/** Runs the entry with `args` and answers how it exited and what it wrote. */
function mandor(entry, args) {
    return new Promise((done, fail) => {
        const child = spawn(process.execPath, [entry, ...args], { env: cleanEnv() });
        const out = [];
        const err = [];

        child.stdout.on('data', (chunk) => out.push(chunk));
        child.stderr.on('data', (chunk) => err.push(chunk));
        child.on('error', fail);
        child.on('close', (code) => {
            done({
                code,
                stdout: Buffer.concat(out).toString('utf8'),
                stderr: Buffer.concat(err).toString('utf8'),
            });
        });
    });
}

/** Answers every request with what it carried, but those under `BROKEN`. */
async function serve(received) {
    const server = createServer((request, response) => {
        received.push(request.url ?? '');
        request.resume();
        request.on('end', () => {
            const status = request.url?.startsWith(BROKEN) === true ? 404 : 200;

            response.writeHead(status, { 'content-type': 'application/json' });
            response.end(JSON.stringify({ url: request.url, headers: request.headers }));
        });
    });

    await new Promise((listening) => server.listen(0, '127.0.0.1', listening));

    return { server, origin: `http://127.0.0.1:${String(server.address().port)}` };
}

/** Fails with what the command wrote, so the log of the job shows why. */
function expectThat(holds, what, result) {
    if (!holds) {
        throw new Error(
            `${what}\nexit code: ${String(result.code)}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
        );
    }
}

/** The document of `--json`, or undefined when stdout holds anything else. */
function parsedRun(stdout) {
    try {
        return JSON.parse(stdout);
    } catch {
        return undefined;
    }
}

/** A version as the program prints it: the one it must be, or any well-formed one. */
function versionLine(expected) {
    return expected === undefined
        ? /^\d+\.\d+\.\d+(?:-[\w.]+)?\n$/u
        : new RegExp(`^${expected.replaceAll('.', '\\.')}\\n$`, 'u');
}

/** The files the package carries beside the program, each with a line its text must hold. */
const BESIDE = [
    { file: 'LICENSE', holds: 'GNU AFFERO GENERAL PUBLIC LICENSE' },
    { file: 'THIRD-PARTY-NOTICES.txt', holds: 'License: ' },
];

/** The license and the notices beside the program: a copy of what it bundles owes them. */
async function carried(entry) {
    for (const { file, holds } of BESIDE) {
        const text = await readFile(join(dirname(entry), file), 'utf8').catch(() => '');

        if (!text.includes(holds)) {
            throw new Error(`The program carries no ${file} beside it, in ${dirname(entry)}.`);
        }
    }
}

/** The checks, in order: each one names what it proves when it fails. */
async function smoke(entry, { repo, out, origin, received, expected }) {
    const version = await mandor(entry, ['--version']);

    expectThat(
        version.code === 0 && versionLine(expected).test(version.stdout),
        `mandor --version prints ${expected ?? 'a version'}`,
        version,
    );
    await carried(entry);

    const listing = await mandor(entry, ['ls', '--repo', repo]);

    expectThat(
        listing.code === 0 &&
            ['Demo', 'Health', 'Ping', 'Echo'].every((name) => listing.stdout.includes(name)),
        'mandor ls lists the example repo',
        listing,
    );

    const run = ['run', 'Demo/Health', '--repo', repo, '--reporter', 'junit', '--out', out];
    const passed = await mandor(entry, [...run, '--var', `baseUrl=${origin}`]);
    const junit = await readFile(join(out, 'mandor-junit.xml'), 'utf8').catch(() => '');

    expectThat(
        passed.code === 0 && received.join(' ') === '/ping /echo',
        'mandor run sends Ping, then Echo with what Ping saw, and exits 0',
        passed,
    );
    expectThat(
        /tests="2"/u.test(junit) && /failures="0"/u.test(junit),
        `mandor run writes a JUnit report of two passing tests:\n${junit}`,
        passed,
    );

    const failed = await mandor(entry, [...run, '--var', `baseUrl=${origin}${BROKEN}`]);

    expectThat(failed.code === 1, 'mandor run exits 1 when a test fails', failed);

    const json = await mandor(entry, [
        ...['run', 'Demo/Health', '--repo', repo, '--json'],
        ...['--var', `baseUrl=${origin}`],
    ]);

    expectThat(
        json.code === 0 && parsedRun(json.stdout)?.passed === true,
        'mandor run --json writes the run as one JSON document on stdout',
        json,
    );

    const unknown = await mandor(entry, ['run', 'Demo/Nothing', '--repo', repo]);

    expectThat(unknown.code === 2, 'mandor run exits 2 when the address matches nothing', unknown);
}

async function main(entry, expected) {
    const dir = await mkdtemp(join(tmpdir(), 'mandor-smoke-'));
    const repo = join(dir, 'repo');
    const received = [];
    const { server, origin } = await serve(received);

    try {
        await cp(REPO, repo, { recursive: true });
        await smoke(resolve(entry), {
            repo,
            out: join(dir, 'reports'),
            origin,
            received,
            expected,
        });
        console.log(`The command line at ${entry} passed its smoke on node ${process.version}.`);
    } finally {
        server.closeAllConnections();
        server.close();
        await rm(dir, { recursive: true, force: true, maxRetries: 5 });
    }
}

const [ENTRY, VERSION] = process.argv.slice(2);

if (ENTRY === undefined) {
    console.error('Usage: node tools/cli/smoke-cli.mjs <path to mandor.mjs> [version]');
    process.exit(2);
}

await main(ENTRY, VERSION);
