#!/usr/bin/env node
/**
 * What the `flakes` workflow repeats, and how many times, read from where the person asked for
 * it: the inputs of a manual run, or the message of the last commit of a `flakes/**` branch.
 *
 * The workflow runs on a Windows machine and bills double, so nothing it was asked is trusted:
 * the path and the count are checked against what a path and a count look like before any
 * command reads them, and what does not fit ends the job here, with the reason.
 *
 * Usage, in a workflow: `node tools/ci/flakes-target.mjs` with `EVENT_NAME`, `INPUT_SPEC`,
 * `INPUT_REPEAT` and `COMMIT_MESSAGE` in the environment, never on the command line. It writes
 * `spec`, `repeat`, `kind` (`e2e` or `vitest`) and `app` (the app of an e2e, else empty) to
 * `GITHUB_OUTPUT`.
 */

import { existsSync, statSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SPEC = /^[A-Za-z0-9_./-]+$/u;
const REPEAT = /^[0-9]{1,3}$/u;

/** The only message a push is read from: the first line, exactly this shape. */
const COMMIT = /^flakes: (?<spec>\S+) x(?<repeat>\S+)$/u;

/** A spec of an app's end-to-end suite is driven by Playwright; any other file by vitest. */
const E2E = /^apps\/(?<app>async|sync)\/tests\/e2e\/[A-Za-z0-9_./-]+\.spec\.ts$/u;

/** The count of a manual run that names none. */
export const DEFAULT_REPEAT = '30';

export class FlakesTargetError extends Error {
    constructor(message) {
        super(message);
        this.name = 'FlakesTargetError';
    }
}

/**
 * @param {{ eventName: string, spec: string, repeat: string, commitMessage: string }} source
 * @returns {{ spec: string, repeat: string }} what was asked, not yet checked
 */
export function askedOf(source) {
    if (source.eventName === 'workflow_dispatch') {
        return { spec: source.spec, repeat: source.repeat === '' ? DEFAULT_REPEAT : source.repeat };
    }

    if (source.eventName === 'push') {
        const asked = COMMIT.exec(source.commitMessage.split('\n')[0]?.trim() ?? '')?.groups;

        if (asked?.['spec'] === undefined || asked['repeat'] === undefined) {
            throw new FlakesTargetError(
                'The last commit of the branch must read exactly "flakes: <path> x<n>".',
            );
        }

        return { spec: asked['spec'], repeat: asked['repeat'] };
    }

    throw new FlakesTargetError(`The workflow does not answer to the event "${source.eventName}".`);
}

/** @param {string} spec */
function checkedSpec(spec) {
    if (!SPEC.test(spec) || spec.startsWith('-') || spec.includes('..')) {
        throw new FlakesTargetError(`"${spec}" is not a path inside the repository.`);
    }
}

/** @param {string} repeat */
function checkedRepeat(repeat) {
    if (!REPEAT.test(repeat) || Number(repeat) < 1) {
        throw new FlakesTargetError(`"${repeat}" is not a number of repetitions from 1 to 999.`);
    }
}

/**
 * @param {{ spec: string, repeat: string }} asked
 * @param {(spec: string) => boolean} isFile whether the path is a file of the checkout
 * @returns {{ spec: string, repeat: string, kind: 'e2e' | 'vitest', app: string }}
 */
export function targetOf(asked, isFile) {
    const { spec, repeat } = asked;

    checkedSpec(spec);
    checkedRepeat(repeat);

    if (!isFile(spec)) {
        throw new FlakesTargetError(`"${spec}" is not a file of this branch.`);
    }

    const app = E2E.exec(spec)?.groups?.['app'];

    return { spec, repeat, kind: app === undefined ? 'vitest' : 'e2e', app: app ?? '' };
}

/** @param {string} root */
function isFileIn(root) {
    return (spec) => {
        const path = join(root, spec);

        return existsSync(path) && statSync(path).isFile();
    };
}

function readTarget() {
    const asked = askedOf({
        eventName: process.env['EVENT_NAME'] ?? '',
        spec: process.env['INPUT_SPEC'] ?? '',
        repeat: process.env['INPUT_REPEAT'] ?? '',
        commitMessage: process.env['COMMIT_MESSAGE'] ?? '',
    });

    return targetOf(asked, isFileIn(process.cwd()));
}

function main() {
    try {
        const lines = Object.entries(readTarget())
            .map(([name, value]) => `${name}=${value}\n`)
            .join('');

        console.log(lines.trim());

        if (process.env['GITHUB_OUTPUT'] !== undefined) {
            appendFileSync(process.env['GITHUB_OUTPUT'], lines);
        }
    } catch (error) {
        if (!(error instanceof FlakesTargetError)) {
            throw error;
        }

        console.error(`::error::${error.message}`);
        process.exitCode = 1;
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    main();
}
