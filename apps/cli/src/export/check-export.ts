import { readFile } from 'node:fs/promises';

import { redactedText } from '@mandor/runner';

import type { CliIo } from '../cli/cli-io.js';
import { EXIT_CODE } from '../cli/exit-code.js';
import type { ExportFile } from './export-files.js';
import { targetsOf } from './write-export.js';

/** How a file on disk stands against what a write of the export would leave in it. */
type Standing = 'same' | 'behind' | 'missing';

/** What stderr says of a file that is not the same: a missing one is told how it gets written. */
const SAYS: Readonly<Record<Exclude<Standing, 'same'>, (path: string) => string>> = {
    behind: (path) => `${path} is not what the workspace exports now`,
    missing: (path) => `${path} is not there: the same command without --check writes it`,
};

/** Whether the file holds the bytes a write of this text leaves, to the byte. */
async function standingOf({ path, text }: ExportFile): Promise<Standing> {
    let written: Buffer;

    try {
        written = await readFile(path);
    } catch (error) {
        // A file nobody can read is a file that is not what the workspace exports now.
        return isMissing(error) ? 'missing' : 'behind';
    }

    return Buffer.from(redactedText(text), 'utf8').equals(written) ? 'same' : 'behind';
}

function isMissing(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/**
 * Compares what the workspace exports now with what is written at `out`, byte by byte, and
 * writes nothing: each file that is missing or differs is named on stderr, and the exit code
 * says whether any did. A pipeline fails on it when the contract it publishes fell behind.
 */
export async function checkExport(
    io: CliIo,
    files: readonly ExportFile[],
    out: string,
): Promise<number> {
    const targets = await targetsOf(files, out);
    const standings = await Promise.all(targets.map(standingOf));
    let fell = false;

    for (const [index, { path }] of targets.entries()) {
        const standing = standings[index] ?? 'behind';

        if (standing !== 'same') {
            fell = true;
            io.err.write(`${SAYS[standing](path)}\n`);
        }
    }

    return fell ? EXIT_CODE.failed : EXIT_CODE.passed;
}
